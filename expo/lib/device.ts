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
export type DocumentFile = { id: string; name: string; uri: string; size: number; addedAt: number };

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
      added.push({ id, name: asset.name, uri: copy.uri, size: asset.size ?? copy.size ?? 0, addedAt: Date.now() });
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
