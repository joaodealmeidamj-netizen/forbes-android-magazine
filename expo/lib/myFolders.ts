import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

/** Folders the reader creates, kept on the device. `deleted` ones wait in "Eliminados". */
export type MyFolder = { id: string; name: string; deleted?: boolean };

const KEY = "omnia.folders";
let folders: MyFolder[] = [];
const listeners = new Set<() => void>();

function set(next: MyFolder[], save = true) {
  folders = next;
  if (save) AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  listeners.forEach((l) => l());
}

AsyncStorage.getItem(KEY)
  .then((raw) => raw && set(JSON.parse(raw), false))
  .catch(() => {});

export const createFolder = (name: string) => set([...folders, { id: `${Date.now()}`, name }]);
export const renameFolder = (id: string, name: string) => set(folders.map((f) => (f.id === id ? { ...f, name } : f)));
export const setFolderDeleted = (id: string, deleted: boolean) => set(folders.map((f) => (f.id === id ? { ...f, deleted } : f)));
export const removeFolder = (id: string) => set(folders.filter((f) => f.id !== id));
export const allFolders = () => folders;

export function useMyFolders() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => folders,
    () => folders,
  );
}
