import AsyncStorage from "@react-native-async-storage/async-storage";
import * as DocumentPicker from "expo-document-picker";
import { Directory, File, Paths } from "expo-file-system";
import * as MediaLibrary from "expo-media-library/legacy";
import { useSyncExternalStore } from "react";

import { notify, plural } from "./alerts";
import { holdLock } from "./appLock";
import { AppState, Platform } from "react-native";

import { type LibraryItem, type LibraryKind, mediaLibrary } from "./storage";

/** A photo, video or song found on the phone. */
export type MediaFile = {
  id: string;
  name: string;
  /** What to show or play: a content address that Android keeps valid while the file exists. */
  uri: string;
  /** Where the file is, for changing it. Null when Android does not say. */
  path: string | null;
  mime: string | null;
  size: number;
  /** Seconds; 0 for photos. */
  duration: number;
  width: number;
  height: number;
  /** When it was taken or last changed, in milliseconds. */
  createdAt: number;
  /** Key of its thumbnail: changes when the file changes. */
  key: string;
  title?: string;
  artist?: string;
  album?: string;
  category?: LibraryItem["category"];
};

/** A document on the phone (or, without the native module, one the person imported into the app). */
export type DocumentFile = { id: string; name: string; uri: string; path: string | null; size: number; addedAt: number; mime?: string };

export type Access = "unknown" | "granted" | "denied" | "unavailable";

type Device = {
  access: Access;
  /** Documents need Android's "All files access"; photos, videos and music need only the media permissions. */
  documentsAccess: Access;
  loading: boolean;
  photos: MediaFile[];
  videos: MediaFile[];
  music: MediaFile[];
  documents: DocumentFile[];
};

const DOCS_KEY = "omnia.documents";
const LIMIT = 500;
const KINDS = ["photo", "video", "audio"] as const;

let state: Device = {
  access: Platform.OS === "web" ? "unavailable" : "unknown",
  documentsAccess: mediaLibrary ? "unknown" : "unavailable",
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
  path: null,
  mime: null,
  size: 0,
  duration: a.duration,
  width: a.width,
  height: a.height,
  createdAt: a.creationTime,
  key: `${a.id}-${a.modificationTime}`,
});

const toMedia = (i: LibraryItem): MediaFile => ({
  id: i.id,
  name: i.name,
  uri: i.uri,
  path: i.path,
  mime: i.mime,
  size: i.size,
  duration: (i.duration ?? 0) / 1000,
  width: i.width ?? 0,
  height: i.height ?? 0,
  createdAt: i.date,
  key: `${i.id}-${i.modified}`,
  title: i.title ?? undefined,
  artist: i.artist ?? undefined,
  album: i.album ?? undefined,
  category: i.category,
});

const toDocument = (i: LibraryItem): DocumentFile => ({ id: i.id, name: i.name, uri: i.uri, path: i.path, size: i.size, addedAt: i.date, mime: i.mime ?? undefined });

const slot = { photos: "photos", videos: "videos", audio: "music", documents: "documents" } as const;

/** Reads one real library from the phone (MediaStore), without touching the others. */
async function loadKind(kind: LibraryKind): Promise<void> {
  if (!mediaLibrary) return;
  if (kind === "documents") {
    // Documents of other apps only show with "All files access".
    const allowed = mediaLibrary.hasAllFilesAccess();
    set({ documentsAccess: allowed ? "granted" : "denied" });
    if (!allowed) return void set({ documents: [] });
  } else if (state.access !== "granted") return;
  try {
    const items = await mediaLibrary.query(kind);
    if (kind === "documents") set({ documents: items.map(toDocument) });
    else set({ [slot[kind]]: items.map(toMedia) } as Partial<Device>);
  } catch {
    // Keep what was loaded before.
  }
}

async function readMedia(): Promise<void> {
  if (mediaLibrary) {
    set({ loading: true });
    await Promise.all((["photos", "videos", "audio", "documents"] as const).map(loadKind));
    set({ loading: false });
    return;
  }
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

/** Reloads the libraries right away, for example after a file was deleted from inside the app. */
const SEEN_KEY = "omnia.newfiles.checked";

/** Tells the person about photos, videos and music that appeared on the phone since the last time the app looked. */
async function announceNewFiles(): Promise<void> {
  try {
    const before = Number(await AsyncStorage.getItem(SEEN_KEY));
    const now = Date.now();
    await AsyncStorage.setItem(SEEN_KEY, String(now));
    // The first look only sets the starting point: everything already there is not "new".
    if (!before || state.access !== "granted") return;
    const fresh = (list: MediaFile[]) => list.filter((f) => f.createdAt > before && f.createdAt <= now).length;
    const [photos, videos, music] = [fresh(state.photos), fresh(state.videos), fresh(state.music)];
    const parts = [photos && plural(photos, "fotografia", "fotografias"), videos && plural(videos, "vídeo", "vídeos"), music && plural(music, "música", "músicas")].filter(Boolean);
    if (parts.length) notify({ title: "Ficheiros novos no telefone", text: `${parts.join(", ")} ${photos + videos + music === 1 ? "chegou" : "chegaram"} desde a última vez.`, category: "Ficheiros", kind: "newFiles" });
  } catch {
    // Not knowing what is new is not worth an error.
  }
}

/** Reads the phone's photos, videos, music and documents again, and says what is new. */
export async function loadMedia(): Promise<void> {
  await readMedia();
  await announceNewFiles();
}

export const refreshLibrary = loadMedia;

/** Asks Android for access to photos, videos and music; returns whether it was given. */
export async function requestAccess(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  holdLock();
  try {
    const answer = await MediaLibrary.requestPermissionsAsync(false, ["photo", "video", "audio"]);
    set({ access: answer.granted ? "granted" : "denied" });
    if (answer.granted || mediaLibrary) await loadMedia();
    return answer.granted;
  } catch {
    set({ access: "unavailable" });
    return false;
  }
}

// Runs once at start: documents saved earlier (without the native module), and the media again if access was already given.
if (Platform.OS !== "web") {
  if (!mediaLibrary) {
    AsyncStorage.getItem(DOCS_KEY)
      .then((raw) => raw && set({ documents: JSON.parse(raw) }))
      .catch(() => {});
  }
  MediaLibrary.getPermissionsAsync(false, ["photo", "video", "audio"])
    .then((answer) => {
      set({ access: answer.granted ? "granted" : answer.canAskAgain ? "unknown" : "denied" });
      return loadMedia();
    })
    .catch(() => set({ access: "unavailable" }));

  if (mediaLibrary) {
    // The phone tells the app when something changes: a new photo, a downloaded video, a deleted or moved file.
    const timers: Partial<Record<LibraryKind, ReturnType<typeof setTimeout>>> = {};
    mediaLibrary.watch((kind) => {
      clearTimeout(timers[kind]);
      timers[kind] = setTimeout(() => void loadKind(kind), 400);
    });
    // Coming back to the app also checks everything again: access may have been given in the settings meanwhile.
    AppState.addEventListener("change", (next) => {
      if (next === "active") void loadMedia();
    });
  }
}

/** Lets the person pick documents and keeps a copy of each inside the app; returns how many were added. */
export async function importDocuments(): Promise<number> {
  if (Platform.OS === "web" || mediaLibrary) return 0;
  holdLock();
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
      added.push({ id, name: asset.name, uri: copy.uri, path: null, size: asset.size ?? copy.size ?? 0, addedAt: Date.now(), mime: asset.mimeType });
    } catch {
      // A file that cannot be copied is skipped.
    }
  }
  if (added.length) {
    notify({ title: "Documentos importados", text: `${plural(added.length, "documento foi guardado", "documentos foram guardados")} no Starbook.`, category: "Ficheiros", kind: "import" });
    const documents = [...added, ...state.documents];
    set({ documents });
    AsyncStorage.setItem(DOCS_KEY, JSON.stringify(documents)).catch(() => {});
  }
  return added.length;
}

export function removeDocument(id: string) {
  if (mediaLibrary) return;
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

export const fileExtension = extensionOf;

const documentKinds: Record<string, string[]> = {
  pdf: ["pdf"],
  texto: ["doc", "docx", "txt", "rtf", "odt", "md", "epub"],
  folhas: ["xls", "xlsx", "csv", "ods"],
  apresentacoes: ["ppt", "pptx", "odp"],
};

const musicCategories: Record<string, NonNullable<MediaFile["category"]>> = {
  musica: "music",
  toques: "ringtone",
  notificacoes: "notification",
  alarmes: "alarm",
  podcasts: "podcast",
  gravacoes: "recording",
  outros: "other",
};

/**
 * Whether a file belongs under a folder's filter. Photos and videos go by the folder they are really in
 * (Camera, Screenshots…); only without a folder do they fall back to the way Android names them.
 */
export function matchesFilter(folder: Kind, filter: string, file: { name: string; path?: string | null; category?: MediaFile["category"] }): boolean {
  const n = file.name.toLowerCase();
  const p = (file.path ?? "").toLowerCase();
  const screen = /screenshot|captura|screen_?shot/.test(p || n);
  const recording = /screen_?record|gravação de ecrã|gravacao de ecra|screenrecord/.test(p || n);
  const camera = (p ? p.includes("/dcim/") || p.includes("/camera") : /^(img|pxl|vid|dsc|mvimg|20\d{6}|photo|video)/.test(n)) && !screen && !recording;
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
  if (filter === "todas") return true;
  return file.category === musicCategories[filter];
}

/** The real files of a folder, newest first. */
export function filesOf(device: Device, folder: Kind): { name: string; path?: string | null; category?: MediaFile["category"] }[] {
  if (folder === "documentos") return device.documents;
  return folder === "fotografias" ? device.photos : folder === "videos" ? device.videos : device.music;
}

/** How many real files a filter holds: filters with none are not offered. */
export function filterCount(device: Device, folder: Kind, filter: string): number {
  return filesOf(device, folder).filter((f) => matchesFilter(folder, filter, f)).length;
}

/** A file shown in "Recentes", whichever folder it belongs to. */
export type Recent = { id: string; kind: Kind; name: string; uri: string; path: string | null; at: number; subtitle: string; mime?: string; media?: MediaFile };

/** The file's format as the phone knows it: JPG, PNG, MP4… Empty when it has none. */
const formatOf = (f: MediaFile) => (extensionOf(f.name) || (f.mime ?? "").split("/")[1] || "").toUpperCase();

/** The line under a file's name: only what the file really has. */
export function subtitleOf(kind: Kind, f: MediaFile): string {
  const parts: string[] = [];
  if (kind === "musica") {
    if (f.artist) parts.push(f.artist);
    if (f.album) parts.push(f.album);
    if (f.duration) parts.push(clock(f.duration));
    if (f.size) parts.push(sizeText(f.size));
  } else if (kind === "videos") {
    if (f.duration) parts.push(clock(f.duration));
    const format = formatOf(f);
    if (format) parts.push(format);
    if (f.size) parts.push(sizeText(f.size));
  } else {
    const format = formatOf(f);
    if (format) parts.push(format);
    if (f.size) parts.push(sizeText(f.size));
  }
  parts.push(shortDate(f.createdAt));
  return parts.join(" · ");
}

export const documentSubtitle = (d: DocumentFile) => `${extensionOf(d.name).toUpperCase() || "Ficheiro"} · ${sizeText(d.size)} · ${shortDate(d.addedAt)}`;

/** The newest files across photos, videos, music and documents. */
export function recentFiles(device: Device, count: number): Recent[] {
  const media = (kind: Kind, list: MediaFile[]): Recent[] =>
    list.slice(0, count).map((m) => ({ id: `${kind}-${m.id}`, kind, name: m.name, uri: m.uri, path: m.path, at: m.createdAt, subtitle: subtitleOf(kind, m), media: m }));
  const docs: Recent[] = device.documents.slice(0, count).map((d) => ({ id: `documentos-${d.id}`, kind: "documentos", name: d.name, uri: d.uri, path: d.path, at: d.addedAt, subtitle: documentSubtitle(d), mime: d.mime }));
  return [...media("fotografias", device.photos), ...media("videos", device.videos), ...media("musica", device.music), ...docs].sort((a, b) => b.at - a.at).slice(0, count);
}
