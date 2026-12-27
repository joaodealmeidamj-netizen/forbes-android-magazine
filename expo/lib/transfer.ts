import * as FileSystem from "expo-file-system/legacy";
import { router } from "expo-router";
import { useSyncExternalStore } from "react";

import { isSignedIn } from "./account";
import { createCloudUpload, finishCloudUpload } from "./api.gen";
import { notify } from "./alerts";
import { recentlyUnlocked, unlockCloud } from "./passcode";
import { addCloudFile, type CloudFile, type CloudFolder, cloudErrorText, cloudFileUrl, cloudUsedBytes, createCloudFolder } from "./cloud";
import { glyph } from "./folders";
import { showPanel } from "./panel";
import { fits, freeBytes, spaceText } from "./quota";
import { copyEntries, friendly, standardLocations, storageAvailable } from "./storage";

// A transfer sends a real copy of the file to the signed-in account on the Starbook Cloud server; the original stays
// where it was. Bringing it back downloads it into the phone's Downloads/Starbook.

export type Transfer = { title: string; to: string; direction: "up" | "down"; progress: number; done: boolean };

let current: Transfer | null = null;
const listeners = new Set<() => void>();
const publish = (next: Transfer | null) => {
  current = next;
  listeners.forEach((l) => l());
};

export function useTransfer() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => current,
    () => current,
  );
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const icons = { cloud: glyph("icloud.and.arrow.up", "cloud_upload"), warning: glyph("exclamationmark.triangle", "warning") };

/** Shows the transfer animation while `work` runs: the bar fills as it goes and closes on "done". */
async function run(title: string, to: string, direction: "up" | "down", work: () => Promise<void>) {
  if (current) {
    showPanel({ icon: icons.cloud, title: "Já há uma transferência", text: "Espera que termine para começar outra." });
    return;
  }
  publish({ title, to, direction, progress: 0.03, done: false });
  // The bar creeps toward 90% while the copy runs, and only the end of the copy takes it to 100%.
  const tick = setInterval(() => {
    if (current && !current.done) publish({ ...current, progress: current.progress + (0.9 - current.progress) * 0.07 });
  }, 120);
  try {
    await Promise.all([work(), wait(1800)]);
    clearInterval(tick);
    publish({ title, to, direction, progress: 1, done: true });
    notify({
      title: direction === "up" ? "Transferência concluída" : "Ficheiro guardado no telefone",
      text: direction === "up" ? `"${title}" já está na pasta ${to} da nuvem.` : `"${title}" foi guardado em ${to}.`,
      category: "Nuvem",
      kind: direction === "up" ? "upload" : "download",
    });
    await wait(1100);
    publish(null);
  } catch (e) {
    clearInterval(tick);
    publish(null);
    notify({ title: "Não foi possível transferir", text: `"${title}": ${friendly(e)}`, category: "Nuvem", kind: direction === "up" ? "upload" : "download", important: true });
    showPanel({ icon: icons.warning, title: "Não foi possível transferir", text: friendly(e) });
  }
}

/** The type of a file from its ending, for when the phone did not say. */
function mimeOf(name: string, mime?: string | null): string | null {
  if (mime) return mime;
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (["jpg", "jpeg", "png", "gif", "webp", "heic", "bmp"].includes(ext)) return `image/${ext === "jpg" ? "jpeg" : ext}`;
  if (["mp4", "mkv", "webm", "3gp", "mov", "avi"].includes(ext)) return `video/${ext === "mkv" ? "x-matroska" : ext === "mov" ? "quicktime" : ext}`;
  if (["mp3", "m4a", "aac", "wav", "ogg", "flac", "opus"].includes(ext)) return `audio/${ext === "mp3" ? "mpeg" : ext}`;
  return null;
}

const safeName = (name: string) => name.replace(/[\\/:*?"<>|]/g, "_");

/** The cloud belongs to an account: without one signed in, this says so and offers the way in. True when signed in. */
export function needsAccount(): boolean {
  if (isSignedIn()) return true;
  showPanel({
    icon: icons.cloud,
    title: "Cria uma conta para usar a nuvem",
    text: "Sem conta não podes guardar ficheiros na nuvem. Cria uma conta Starbook e ganhas 500 MB grátis. Se já tens conta, entra.",
    choices: [
      { label: "Criar conta", onPress: () => router.push("/criar-conta") },
      { label: "Já tenho conta. Entrar", onPress: () => router.push("/entrar") },
    ],
  });
  return false;
}

/** A cloud file as a real file on this phone: its own place, or a fresh download into the app's temporary folder. */
export async function localCopy(file: CloudFile): Promise<string> {
  if (file.uri) return decodeURI(file.uri.replace(/^file:\/\//, ""));
  const dir = `${FileSystem.cacheDirectory ?? ""}nuvem/${file.id}/`;
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  const target = `${dir}${safeName(file.name)}`;
  let url: string;
  try {
    url = await cloudFileUrl(file);
  } catch (e) {
    throw new Error(cloudErrorText(e));
  }
  const done = await FileSystem.downloadAsync(url, target);
  if (done.status >= 300) throw new Error("Não foi possível descarregar o ficheiro da nuvem.");
  return decodeURI(target.replace(/^file:\/\//, ""));
}

/** Sends a file of the phone to a folder of the account's cloud. */
export async function transferToCloud(file: { path: string; name: string; mime?: string | null }, folder: CloudFolder) {
  if (!needsAccount()) return;
  // The code was just typed when the folder was chosen; any other way in asks for it here.
  if (!recentlyUnlocked() && !(await unlockCloud(`Para guardar "${file.name}" na nuvem`))) return;
  // Each account has 500 MB free: a file that no longer fits is refused before anything is sent.
  const source = await FileSystem.getInfoAsync(`file://${file.path}`).catch(() => null);
  const size = source?.exists ? source.size : 0;
  const used = cloudUsedBytes();
  if (!fits(used, size)) {
    showPanel({
      icon: icons.warning,
      title: "Sem espaço na nuvem",
      text: `"${file.name}" ocupa ${spaceText(size)} e só tens ${spaceText(freeBytes(used))} livres dos 500 MB grátis. Apaga ficheiros da nuvem para libertar espaço.`,
    });
    return;
  }
  return run(file.name, folder.name, "up", async () => {
    const name = safeName(file.name);
    const mime = mimeOf(name, file.mime);
    try {
      // The server checks the space again, says where the bytes go, and records the file once they arrived.
      const ticket = await createCloudUpload({ name, size });
      const sent = await FileSystem.uploadAsync(ticket.url, `file://${file.path}`, {
        httpMethod: "PUT",
        uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
        headers: { "content-type": mime ?? "application/octet-stream", "x-upsert": "false" },
      });
      if (sent.status >= 300) throw new Error("upload");
      const saved = await finishCloudUpload({ path: ticket.path, name, folder: folder.name, mime });
      addCloudFile({ id: saved.id, folderId: folder.id, name: saved.name, size: saved.size, mime: saved.mime, at: Date.parse(saved.createdAt), path: saved.path });
    } catch (e) {
      throw new Error(cloudErrorText(e));
    }
  });
}

/** Brings a cloud file into the phone's Downloads/Starbook, where the phone's own file manager shows it. */
export function transferToPhone(file: CloudFile) {
  if (!storageAvailable) {
    showPanel({ icon: icons.cloud, title: "Só na aplicação Android", text: "Trazer ficheiros para o telefone funciona na aplicação Android instalada." });
    return;
  }
  return run(file.name, "Downloads/Starbook", "down", async () => {
    const downloads = (await standardLocations()).find((l) => l.id === "downloads")?.path;
    if (!downloads) throw new Error("O telefone não tem uma pasta Downloads.");
    const destination = `${downloads}/Starbook`;
    await FileSystem.makeDirectoryAsync(`file://${destination}`, { intermediates: true });
    await copyEntries([await localCopy(file)], destination);
  });
}

/** Asks which cloud folder the file goes to (or creates one), then starts the transfer. */
export async function sendToCloud(file: { path?: string | null; name: string; mime?: string | null }, folders: CloudFolder[]) {
  const path = file.path;
  if (!path) {
    showPanel({ icon: icons.warning, title: "Não foi possível transferir", text: "O telefone não indica onde está este ficheiro." });
    return;
  }
  if (!needsAccount()) return;
  // Every save to the cloud starts with the cloud code.
  if (!(await unlockCloud(`Para guardar "${file.name}" na nuvem`))) return;
  const go = (folder: CloudFolder) => void transferToCloud({ path, name: file.name, mime: file.mime }, folder);
  const create = () =>
    showPanel({
      icon: glyph("folder.badge.plus", "create_new_folder"),
      title: "Nova pasta na nuvem",
      text: "Escreve o nome da pasta onde queres guardar este ficheiro.",
      input: { placeholder: "Nome da pasta", label: "Criar e transferir", onSubmit: (name) => go({ id: createCloudFolder(name), name }) },
    });
  if (folders.length === 0) return create();
  showPanel({
    icon: icons.cloud,
    title: "Transferir para a nuvem",
    text: `Em que pasta guardas "${file.name}"? O ficheiro continua também no telefone.`,
    choices: [...folders.map((f) => ({ label: f.name, onPress: () => go(f) })), { label: "Nova pasta…", onPress: create }],
  });
}
