import { requireOptionalNativeModule } from "expo";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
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

type Native = {
  hasAllFilesAccess(): boolean;
  openAllFilesAccessSettings(): void;
  getRoots(): Promise<StorageRoot[]>;
  getLocations(): Promise<StorageLocation[]>;
  listDirectory(path: string): Promise<StorageEntry[]>;
  startWatching(path: string): void;
  stopWatching(path: string): void;
  addListener(event: "onChange", listener: (change: { path: string; name: string | null }) => void): { remove(): void };
};

// Null on the web, on iPhone and in Expo Go: there the app keeps working as before.
const native = Platform.OS === "android" ? requireOptionalNativeModule<Native>("OmniaStorage") : null;

export const storageAvailable = native !== null;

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

/** Whether Omnia may read the phone's storage. Checked again each time the app comes back from the system settings. */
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
