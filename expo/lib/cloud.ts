import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

// Interface only: nothing here reaches a server yet. Folders and sends are kept on this phone until the
// Omnia Cloud server exists; then `Share.status` becomes the server's answer.

/** A folder that lives only in the cloud: it never shows on the Ficheiros page. */
export type CloudFolder = { id: string; name: string };

/** Content sent to another person's ID. */
export type Share = { id: string; to: string; what: string; at: number; status: "waiting" };

type Cloud = { folders: CloudFolder[]; sent: Share[]; myId: string };

const KEY = "omnia.cloud";
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Looks like OMN-7K2P9Q: no 0, 1, I or O, which are easy to mix up when read aloud. */
function makeId(): string {
  let code = "";
  for (let i = 0; i < 6; i++) code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return `OMN-${code}`;
}

let state: Cloud = { folders: [], sent: [], myId: makeId() };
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
    state = { folders: saved.folders ?? [], sent: saved.sent ?? [], myId: saved.myId ?? state.myId };
    listeners.forEach((l) => l());
  })
  .catch(() => {});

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

export const createCloudFolder = (name: string) =>
  set({ ...state, folders: [...state.folders, { id: `${Date.now()}`, name }] });

export const renameCloudFolder = (id: string, name: string) =>
  set({ ...state, folders: state.folders.map((f) => (f.id === id ? { ...f, name } : f)) });

export const deleteCloudFolder = (id: string) => set({ ...state, folders: state.folders.filter((f) => f.id !== id) });

export const sendContent = (to: string, what: string) =>
  set({ ...state, sent: [{ id: `${Date.now()}`, to, what, at: Date.now(), status: "waiting" }, ...state.sent] });

export const cancelShare = (id: string) => set({ ...state, sent: state.sent.filter((s) => s.id !== id) });

/** Normalises what was typed ("omn 7k2p9q" becomes "OMN-7K2P9Q") and says whether it has the shape of an ID. */
export function parseId(text: string): string | null {
  const code = text.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^OMN/, "");
  return /^[A-Z0-9]{6}$/.test(code) ? `OMN-${code}` : null;
}

const months = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const shortDate = (time: number) => `${new Date(time).getDate()} ${months[new Date(time).getMonth()]}`;
