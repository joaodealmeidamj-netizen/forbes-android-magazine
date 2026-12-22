import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system/legacy";
import { useSyncExternalStore } from "react";

import { notify } from "./alerts";
import * as api from "./api.gen";
import { BackendUnavailableError } from "./lovable-api";
import { usedBytes } from "./quota";

// The files of the cloud live on the Omnia Cloud server, in the signed-in account (500 MB free each). This phone
// keeps a copy of the list, to show it at once, and the folders: a folder is the name its files carry on the server,
// so an empty one exists only here. Sends between friends are still kept on this phone, waiting.

/** A folder that lives only in the cloud: it never shows on the Ficheiros page. */
export type CloudFolder = { id: string; name: string };

/** Content sent to another person's ID. */
export type Share = { id: string; to: string; what: string; at: number; status: "waiting" };

/**
 * A file of the cloud. `path` is where the server keeps it. A file saved before the cloud was connected has a
 * `uri` instead: its bytes are still in the app's own storage, on this phone only.
 */
export type CloudFile = { id: string; folderId: string; name: string; size: number; mime: string | null; at: number; path?: string; uri?: string };

type Cloud = { folders: CloudFolder[]; files: CloudFile[]; sent: Share[]; myId: string };

/** True for a file that lives in the cloud, not in the phone's own storage. */
export const isCloudPath = (path: string | null | undefined) => Boolean(path) && path!.startsWith(decodeURI(cloudDir.replace(/^file:\/\//, "")));

/** Where the cloud's files are kept on this phone: one folder per file, so the original name stays intact. */
export const cloudDir = `${FileSystem.documentDirectory ?? ""}cloud/`;

const KEY = "omnia.cloud";
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Looks like OMN-7K2P9Q: no 0, 1, I or O, which are easy to mix up when read aloud. */
function makeId(): string {
  let code = "";
  for (let i = 0; i < 6; i++) code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return `OMN-${code}`;
}

let state: Cloud = { folders: [], files: [], sent: [], myId: makeId() };
const listeners = new Set<() => void>();

function set(next: Cloud) {
  state = next;
  AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  listeners.forEach((l) => l());
}

AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (!raw) return set(state); // first run: keep the ID made above
    const saved = JSON.parse(raw) as Partial<Cloud>;
    state = { folders: saved.folders ?? [], files: saved.files ?? [], sent: saved.sent ?? [], myId: saved.myId ?? state.myId };
    listeners.forEach((l) => l());
  })
  .catch(() => {});

/** What went wrong with the cloud, in words for the person. */
export function cloudErrorText(error: unknown): string {
  if (error instanceof BackendUnavailableError) return "A nuvem não está disponível nesta pré-visualização.";
  if (error instanceof api.ApiError) {
    if (error.status === 413) return "Sem espaço na nuvem: cada conta tem 500 MB grátis. Apaga ficheiros para libertar espaço.";
    if (error.status === 401) return "Entra na tua conta Omnia para usares a nuvem.";
    if (error.status === 404) return "Esse ficheiro já não está na nuvem.";
  }
  return "Não foi possível ligar à nuvem. Verifica a internet e tenta de novo.";
}

const failed = (title: string, error: unknown) => notify({ title, text: cloudErrorText(error), category: "Nuvem", kind: "upload", important: true });

/** The folder with this name, made when there is none yet. */
function folderNamed(folders: CloudFolder[], name: string): CloudFolder {
  const found = folders.find((f) => f.name === name);
  if (found) return found;
  const made = { id: `${Date.now()}-${folders.length}`, name };
  folders.push(made);
  return made;
}

/** Reads the account's files from the server. Quiet when nobody is signed in or there is no network. */
export async function refreshCloud(): Promise<void> {
  try {
    const { files } = await api.listCloudFiles();
    const folders = [...state.folders];
    const fromServer = files.map((f): CloudFile => ({
      id: f.id,
      folderId: folderNamed(folders, f.folder || "Sem pasta").id,
      name: f.name,
      size: f.size,
      mime: f.mime,
      at: Date.parse(f.createdAt),
      path: f.path,
    }));
    set({ ...state, folders, files: [...fromServer, ...state.files.filter((f) => !f.path)] });
  } catch {
    // The list kept on the phone goes on showing.
  }
}

/** On signing out: the account's files leave this phone's list; what was only on this phone stays. */
export function clearCloudAccount() {
  set({ ...state, files: state.files.filter((f) => !f.path) });
}

/** The Omnia ID the server gave this account. */
export function setMyId(myId: string) {
  if (myId !== state.myId) set({ ...state, myId });
}

/** Where to open or download a file from: its own place on the phone, or a link of the server good for one hour. */
export async function cloudFileUrl(file: CloudFile): Promise<string> {
  if (file.uri) return file.uri;
  return (await api.getCloudFileUrl({ id: file.id })).url;
}

export function useCloud(): Cloud {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

/** Creates a cloud folder and gives back its id; a name already in use gives back that folder. */
export function createCloudFolder(name: string): string {
  const same = state.folders.find((f) => f.name === name.trim());
  if (same) return same.id;
  const id = `${Date.now()}`;
  set({ ...state, folders: [...state.folders, { id, name: name.trim() }] });
  return id;
}

export function renameCloudFolder(id: string, name: string) {
  const folder = state.folders.find((f) => f.id === id);
  const to = name.trim();
  if (!folder || !to || to === folder.name) return;
  const before = state;
  set({ ...state, folders: state.folders.map((f) => (f.id === id ? { ...f, name: to } : f)) });
  if (!state.files.some((f) => f.folderId === id && f.path)) return;
  api.renameCloudFolder({ from: folder.name, to }).catch((e) => {
    set({ ...state, folders: before.folders });
    failed("Não foi possível mudar o nome da pasta", e);
  });
}

const wipe = (files: CloudFile[]) => files.filter((f) => f.uri).forEach((f) => FileSystem.deleteAsync(`${cloudDir}${f.id}`, { idempotent: true }).catch(() => {}));

export function deleteCloudFolder(id: string) {
  const folder = state.folders.find((f) => f.id === id);
  if (!folder) return;
  const inside = state.files.filter((f) => f.folderId === id);
  wipe(inside);
  set({ ...state, folders: state.folders.filter((f) => f.id !== id), files: state.files.filter((f) => f.folderId !== id) });
  if (!inside.some((f) => f.path)) return;
  api.deleteCloudFolder({ name: folder.name }).catch((e) => {
    failed("Não foi possível eliminar a pasta", e);
    void refreshCloud();
  });
}

/** How many bytes of the account's free space are taken right now. */
export const cloudUsedBytes = () => usedBytes(state.files);

export const addCloudFile = (file: CloudFile) => set({ ...state, files: [file, ...state.files] });

export function removeCloudFile(id: string) {
  const file = state.files.find((f) => f.id === id);
  if (!file) return;
  wipe([file]);
  set({ ...state, files: state.files.filter((f) => f.id !== id) });
  if (!file.path) return;
  api.deleteCloudFile({ id }).catch((e) => {
    failed("Não foi possível eliminar o ficheiro", e);
    void refreshCloud();
  });
}

export function sendContent(to: string, what: string) {
  set({ ...state, sent: [{ id: `${Date.now()}`, to, what, at: Date.now(), status: "waiting" }, ...state.sent] });
  notify({ title: "Envio preparado", text: `"${what}" fica à espera para ser enviado a ${to}.`, category: "Nuvem", kind: "share" });
}

export const cancelShare = (id: string) => set({ ...state, sent: state.sent.filter((s) => s.id !== id) });

/** Normalises what was typed ("omn 7k2p9q" becomes "OMN-7K2P9Q") and says whether it has the shape of an ID. */
export function parseId(text: string): string | null {
  const code = text.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^OMN/, "");
  return /^[A-Z0-9]{6}$/.test(code) ? `OMN-${code}` : null;
}

const months = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const shortDate = (time: number) => `${new Date(time).getDate()} ${months[new Date(time).getMonth()]}`;
