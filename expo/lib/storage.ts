import { holdLock } from "./appLock";
import { requireOptionalNativeModule } from "expo";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { AppState, PermissionsAndroid, Platform } from "react-native";

/** The real storage of an Android phone. Only exists in an Android build that includes the omnia-storage module. */
export type StorageRoot = { id: string; name: string; path: string; primary: boolean; total: number; free: number };
export type StorageLocation = { id: string; name: string; path: string };
export type StorageEntry = {
  name: string;
  path: string;
  isDirectory: boolean;
  size: number;
  modified: number;
  mime: string | null;
  hidden: boolean;
  items: number | null;
};

export type StorageInfo = {
  name: string;
  path: string;
  parent: string | null;
  isDirectory: boolean;
  size: number;
  modified: number;
  readable: boolean;
  writable: boolean;
  mime: string | null;
  items: number | null;
};

export type LibraryKind = "photos" | "videos" | "audio" | "documents";

/** One real file of the phone's media library, as Android's MediaStore lists it. */
export type LibraryItem = {
  id: string;
  name: string;
  uri: string;
  path: string | null;
  mime: string | null;
  size: number;
  modified: number;
  /** When it was taken or last changed, in milliseconds. */
  date: number;
  width?: number;
  height?: number;
  /** Milliseconds. */
  duration?: number;
  title?: string | null;
  artist?: string | null;
  album?: string | null;
  category?: "music" | "ringtone" | "notification" | "alarm" | "podcast" | "recording" | "other";
};

type Native = {
  hasAllFilesAccess(): boolean;
  openAllFilesAccessSettings(): void;
  queryLibrary(kind: LibraryKind): Promise<LibraryItem[]>;
  thumbnail(uri: string, kind: LibraryKind, key: string, size: number): Promise<string | null>;
  startLibraryWatch(): void;
  stopLibraryWatch(): void;
  addListener(event: "onLibraryChange", listener: (change: { kind: LibraryKind }) => void): { remove(): void };
  getRoots(): Promise<StorageRoot[]>;
  getLocations(): Promise<StorageLocation[]>;
  listDirectory(path: string): Promise<StorageEntry[]>;
  getInfo(path: string): Promise<StorageInfo>;
  createDirectory(parent: string, name: string): Promise<string>;
  rename(path: string, name: string): Promise<string>;
  copy(paths: string[], destination: string): Promise<string[]>;
  move(paths: string[], destination: string): Promise<string[]>;
  delete(paths: string[]): Promise<number>;
  search(query: string, kind: string, since: number, limit: number): Promise<StorageEntry[]>;
  analyze(): Promise<StorageReport>;
  openFile(path: string, mime: string | null): void;
  shareFiles(paths: string[], mime: string | null): void;
  startWatching(path: string): void;
  stopWatching(path: string): void;
  addListener(event: "onChange", listener: (change: { path: string; name: string | null }) => void): { remove(): void };
};

// Null on the web, on iPhone and in Expo Go: there the app keeps working as before.
const native = Platform.OS === "android" ? requireOptionalNativeModule<Native>("OmniaStorage") : null;

export const storageAvailable = native !== null;

/** The phone's real media library (MediaStore). Null where the native module does not exist. */
export const mediaLibrary = native
  ? {
      query: (kind: LibraryKind) => native.queryLibrary(kind),
      thumbnail: (uri: string, kind: LibraryKind, key: string, size: number) => native.thumbnail(uri, kind, key, size),
      hasAllFilesAccess: () => {
        try {
          return native.hasAllFilesAccess();
        } catch {
          return false;
        }
      },
      /** Calls `onChange` whenever a photo, video, song or document is added, changed, moved or deleted on the phone. */
      watch: (onChange: (kind: LibraryKind) => void) => {
        native.startLibraryWatch();
        const sub = native.addListener("onLibraryChange", (change) => onChange(change.kind));
        return () => {
          sub.remove();
          native.stopLibraryWatch();
        };
      },
    }
  : null;

export const gigabytes = (bytes: number) => `${(bytes / 1e9).toFixed(1).replace(".", ",")} GB`;

export type StorageAccess = "unavailable" | "unknown" | "granted" | "denied";

function checkAccess(): StorageAccess {
  if (!native) return "unavailable";
  try {
    return native.hasAllFilesAccess() ? "granted" : "denied";
  } catch {
    return "denied";
  }
}

/** Whether Starbook may read the phone's storage. Checked again each time the app comes back from the system settings. */
export function useStorageAccess() {
  const [access, setAccess] = useState<StorageAccess>(native ? "unknown" : "unavailable");
  const refresh = useCallback(() => setAccess(checkAccess()), []);

  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  /** Android 11+: opens the system screen "All files access". Older versions: the usual permission dialog. */
  const request = useCallback(async () => {
    if (!native) return;
    if (Number(Platform.Version) >= 30) {
      native.openAllFilesAccessSettings();
      return;
    }
    await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE,
      PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE,
    ]);
    refresh();
  }, [refresh]);

  return { access, request, refresh };
}

/** The phone's storage volumes and its standard folders (Downloads, Documents, Pictures…) that really exist. */
export function useStoragePlaces(enabled: boolean) {
  const [places, setPlaces] = useState<{ roots: StorageRoot[]; locations: StorageLocation[] } | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!native || !enabled) return;
      let current = true;
      Promise.all([native.getRoots(), native.getLocations()])
        .then(([roots, locations]) => current && setPlaces({ roots, locations }))
        .catch(() => current && setPlaces({ roots: [], locations: [] }));
      return () => {
        current = false;
      };
    }, [enabled]),
  );

  return places;
}

/** How much of the phone's internal storage is used, read from Android itself. Null where it cannot be measured. */
export function useStorageUsage() {
  const [usage, setUsage] = useState<{ total: number; free: number } | null>(null);

  const refresh = useCallback(() => {
    if (!native) return;
    native
      .getRoots()
      .then((roots) => {
        const main = roots.find((r) => r.primary) ?? roots[0];
        setUsage(main && main.total > 0 ? { total: main.total, free: main.free } : null);
      })
      .catch(() => setUsage(null));
  }, []);

  // Measured again each time the page is shown and each time the app comes back to the front.
  useFocusEffect(
    useCallback(() => {
      refresh();
      const sub = AppState.addEventListener("change", (state) => {
        if (state === "active") refresh();
      });
      return () => sub.remove();
    }, [refresh]),
  );

  return usage;
}

/** The phone's real Downloads folder and how many visible items it holds; null when it does not exist or cannot be read. */
export function useDownloadsFolder(enabled: boolean) {
  const [found, setFound] = useState<{ path: string; count: number } | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!native || !enabled) return setFound(null);
      let current = true;
      native
        .getLocations()
        .then(async (locations) => {
          const path = locations.find((l) => l.id === "downloads")?.path;
          if (!path) return current && setFound(null);
          const entries = await native.listDirectory(path);
          if (current) setFound({ path, count: entries.filter((e) => !e.hidden).length });
        })
        .catch(() => current && setFound(null));
      return () => {
        current = false;
      };
    }, [enabled]),
  );

  return found;
}

const byFoldersThenName = (a: StorageEntry, b: StorageEntry) =>
  a.isDirectory === b.isDirectory ? a.name.localeCompare(b.name, "pt", { sensitivity: "base" }) : a.isDirectory ? -1 : 1;

/** The real content of a folder. It reloads when something inside it changes, whoever changed it. */
export function useDirectory(path: string) {
  const [entries, setEntries] = useState<StorageEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!native) return;
    try {
      const list = await native.listDirectory(path);
      setEntries(list.filter((e) => !e.hidden).sort(byFoldersThenName));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível ler esta pasta.");
    }
  }, [path]);

  useFocusEffect(
    useCallback(() => {
      if (!native) return;
      load();
      let timer: ReturnType<typeof setTimeout> | undefined;
      native.startWatching(path);
      const sub = native.addListener("onChange", (change) => {
        if (change.path !== path) return;
        clearTimeout(timer);
        timer = setTimeout(load, 250);
      });
      return () => {
        clearTimeout(timer);
        sub.remove();
        native.stopWatching(path);
      };
    }, [path, load]),
  );

  return { entries, error, reload: load };
}

const need = (): Native => {
  if (!native) throw new Error("O acesso ao armazenamento não está disponível neste telefone.");
  return native;
};

/** The phone's own wording for a failure, without Expo's "Calling the function has failed" wrapper. */
export function friendly(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  const cause = text.split("Caused by:").pop() ?? text;
  return cause.split("\n")[0].trim() || "Não foi possível concluir a operação.";
}

export const getInfo = (path: string) => need().getInfo(path);
export const listFolder = (path: string) => need().listDirectory(path);
export const createFolder = (parent: string, name: string) => need().createDirectory(parent, name);
export const renameEntry = (path: string, name: string) => need().rename(path, name);
/** The phone's standard folders that really exist. */
export const standardLocations = () => need().getLocations();
export const copyEntries = (paths: string[], destination: string) => need().copy(paths, destination);
export const moveEntries = (paths: string[], destination: string) => need().move(paths, destination);
export const deleteEntries = (paths: string[]) => need().delete(paths);

/** Opens a file in whichever app the person picks. Throws when no app opens its type. */
export const openWithApp = (path: string, mime: string | null) => need().openFile(path, mime);
export const shareWithApps = (paths: string[], mime: string | null = null) => {
  holdLock();
  return need().shareFiles(paths, mime);
};

/** A new folder at the root of the internal storage, the same place the phone's file manager starts at. */
export async function createInInternalStorage(name: string): Promise<string> {
  const roots = await need().getRoots();
  const primary = roots.find((r) => r.primary) ?? roots[0];
  if (!primary) throw new Error("Não foi possível encontrar o armazenamento interno.");
  return need().createDirectory(primary.path, name);
}

export const bytesText = (bytes: number) => {
  if (bytes >= 1e9) return gigabytes(bytes);
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
};

/** What "Copiar" or "Mover" picked up, waiting for a folder to be pasted into. */
export type Clipboard = { mode: "copy" | "move"; paths: string[] } | null;

let clipboard: Clipboard = null;
const clipboardListeners = new Set<() => void>();

export function setClipboard(next: Clipboard) {
  clipboard = next;
  clipboardListeners.forEach((l) => l());
}

export function useClipboard(): Clipboard {
  return useSyncExternalStore(
    (l) => {
      clipboardListeners.add(l);
      return () => void clipboardListeners.delete(l);
    },
    () => clipboard,
    () => clipboard,
  );
}

export type SearchKind = "all" | "photos" | "videos" | "audio" | "documents" | "folder";

/** Searches every folder of the phone by name (accents and capitals ignored), by type and by date. */
export const searchFiles = (query: string, kind: SearchKind = "all", since = 0, limit = 300) => need().search(query, kind, since, limit);

/** What could be cleaned: large files, old files, and groups of identical files (oldest copy first). */
export type StorageReport = { scanned: number; large: StorageEntry[]; old: StorageEntry[]; duplicates: StorageEntry[][] };
export const analyzeStorage = () => need().analyze();

export async function internalRoot(): Promise<string> {
  const roots = await need().getRoots();
  const primary = roots.find((r) => r.primary) ?? roots[0];
  if (!primary) throw new Error("Não foi possível encontrar o armazenamento interno.");
  return primary.path;
}
