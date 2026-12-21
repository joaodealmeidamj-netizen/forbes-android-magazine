import AsyncStorage from "@react-native-async-storage/async-storage";
import * as DocumentPicker from "expo-document-picker";
import { Directory, File, Paths } from "expo-file-system";
import * as MediaLibrary from "expo-media-library/legacy";
import { useSyncExternalStore } from "react";
import { Platform } from "react-native";

/** A photo, video or song found on the phone. */
export type MediaFile = {
  id: string;
  name: string;
  uri: string;
  /** Seconds; 0 for photos. */
  duration: number;
  width: number;
  height: number;
  createdAt: number;
};

/** A document the person chose; its copy lives inside the app. */
export type DocumentFile = { id: string; name: string; uri: string; size: number; addedAt: number; mime?: string };

export type Access = "unknown" | "granted" | "denied" | "unavailable";

type Device = { access: Access; loading: boolean; photos: MediaFile[]; videos: MediaFile[]; music: MediaFile[]; documents: DocumentFile[] };

const DOCS_KEY = "omnia.documents";
const LIMIT = 500;
const KINDS = ["photo", "video", "audio"] as const;

let state: Device = {
  access: Platform.OS === "web" ? "unavailable" : "unknown",
  loading: false,
  photos: [],
  videos: [],
  music: [],
  documents: [],
};
const listeners = new Set<() => void>();

function set(next: Partial<Device>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

export function useDevice(): Device {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

const toFile = (a: MediaLibrary.Asset): MediaFile => ({
  id: a.id,
  name: a.filename,
  uri: a.uri,
  duration: a.duration,
  width: a.width,
  height: a.height,
  createdAt: a.creationTime,
});

/** Reads the newest photos, videos and music from the phone. */
export async function loadMedia(): Promise<void> {
  if (state.access !== "granted") return;
  set({ loading: true });
  try {
    const [photos, videos, music] = await Promise.all(
      KINDS.map((kind) => MediaLibrary.getAssetsAsync({ mediaType: kind, first: LIMIT, sortBy: [["creationTime", false]] })),
    );
    set({ photos: photos.assets.map(toFile), videos: videos.assets.map(toFile), music: music.assets.map(toFile) });
  } catch {
    // Keep what was loaded before.
  } finally {
    set({ loading: false });
  }
}

/** Asks Android for access to photos, videos and music; returns whether it was given. */
export async function requestAccess(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  try {
    const answer = await MediaLibrary.requestPermissionsAsync(false, ["photo", "video", "audio"]);
    set({ access: answer.granted ? "granted" : "denied" });
    if (answer.granted) await loadMedia();
    return answer.granted;
  } catch {
    set({ access: "unavailable" });
    return false;
  }
}

// Runs once at start: documents saved earlier, and the media again if access was already given.
if (Platform.OS !== "web") {
  AsyncStorage.getItem(DOCS_KEY)
    .then((raw) => raw && set({ documents: JSON.parse(raw) }))
    .catch(() => {});
  MediaLibrary.getPermissionsAsync(false, ["photo", "video", "audio"])
    .then((answer) => {
      set({ access: answer.granted ? "granted" : answer.canAskAgain ? "unknown" : "denied" });
      return loadMedia();
    })
    .catch(() => set({ access: "unavailable" }));
}

/** Lets the person pick documents and keeps a copy of each inside the app; returns how many were added. */
export async function importDocuments(): Promise<number> {
  if (Platform.OS === "web") return 0;
  const result = await DocumentPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: true, type: "*/*" });
  if (result.canceled) return 0;
  const folder = new Directory(Paths.document, "documentos");
  folder.create({ intermediates: true, idempotent: true });
  const added: DocumentFile[] = [];
  for (const asset of result.assets) {
    const id = `${Date.now()}${added.length}`;
    // The id in the name keeps two documents with the same name apart.
    const copy = new File(folder, `${id}-${asset.name}`);
    try {
      new File(asset.uri).copy(copy);
      added.push({ id, name: asset.name, uri: copy.uri, size: asset.size ?? copy.size ?? 0, addedAt: Date.now(), mime: asset.mimeType });
    } catch {
      // A file that cannot be copied is skipped.
    }
  }
  if (added.length) {
    const documents = [...added, ...state.documents];
    set({ documents });
    AsyncStorage.setItem(DOCS_KEY, JSON.stringify(documents)).catch(() => {});
  }
  return added.length;
}

export function removeDocument(id: string) {
  const gone = state.documents.find((d) => d.id === id);
  if (!gone) return;
  try {
    new File(gone.uri).delete();
  } catch {
    // Already gone.
  }
  const documents = state.documents.filter((d) => d.id !== id);
  set({ documents });
  AsyncStorage.setItem(DOCS_KEY, JSON.stringify(documents)).catch(() => {});
}

const months = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export function shortDate(time: number): string {
  const d = new Date(time);
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

export function clock(seconds: number): string {
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function sizeText(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export type Kind = "documentos" | "fotografias" | "videos" | "musica";

const extensionOf = (name: string) => (name.includes(".") ? name.split(".").pop()!.toLowerCase() : "");

const documentKinds: Record<string, string[]> = {
  pdf: ["pdf"],
  texto: ["doc", "docx", "txt", "rtf", "odt", "md"],
  folhas: ["xls", "xlsx", "csv", "ods"],
  apresentacoes: ["ppt", "pptx", "odp"],
};

/**
 * Whether a file belongs under a folder's filter. The phone does not say where a photo came from, so
 * "Câmara", "Capturas de ecrã" and the like go by the file's name, as Android names them.
 */
export function matchesFilter(folder: Kind, filter: string, name: string): boolean {
  const n = name.toLowerCase();
  const screen = /screenshot|captura|screen_?shot/.test(n);
  const recording = /screen_?record|gravação|gravacao|screenrecord/.test(n);
  const camera = /^(img|pxl|vid|dsc|mvimg|20\d{6}|photo|video)/.test(n) && !screen && !recording;
  if (folder === "documentos") return filter === "todos" || (documentKinds[filter] ?? []).includes(extensionOf(n));
  if (folder === "fotografias") {
    if (filter === "camara") return camera;
    if (filter === "capturas") return screen;
    if (filter === "transferidas") return !camera && !screen;
    return true;
  }
  if (folder === "videos") {
    if (filter === "camara") return camera;
    if (filter === "gravacoes") return recording;
    if (filter === "transferidos") return !camera && !recording;
    return true;
  }
  return filter === "faixas";
}

/** A file shown in "Recentes", whichever folder it belongs to. */
export type Recent = { id: string; kind: Kind; name: string; uri: string; at: number; subtitle: string; mime?: string };

/** The newest files across photos, videos, music and documents. */
export function recentFiles(device: Device, count: number): Recent[] {
  const media = (kind: Kind, list: MediaFile[]): Recent[] =>
    list.slice(0, count).map((m) => ({ id: `${kind}-${m.id}`, kind, name: m.name, uri: m.uri, at: m.createdAt, subtitle: shortDate(m.createdAt) }));
  const docs: Recent[] = device.documents.slice(0, count).map((d) => ({ id: `documentos-${d.id}`, kind: "documentos", name: d.name, uri: d.uri, at: d.addedAt, subtitle: `${sizeText(d.size)} · ${shortDate(d.addedAt)}`, mime: d.mime }));
  return [...media("fotografias", device.photos), ...media("videos", device.videos), ...media("musica", device.music), ...docs].sort((a, b) => b.at - a.at).slice(0, count);
}
