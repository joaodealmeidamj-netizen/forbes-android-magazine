import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

type Library = { saved: string[]; read: string[] };

const KEY = "capital.library";
let state: Library = { saved: [], read: [] };
const listeners = new Set<() => void>();

function set(next: Library) {
  state = next;
  for (const notify of listeners) notify();
  AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
}

AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (!raw) return;
    const stored = JSON.parse(raw) as Partial<Library>;
    state = { saved: stored.saved ?? [], read: stored.read ?? [] };
    for (const notify of listeners) notify();
  })
  .catch(() => {});

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

/** The stories this person saved and the ones already read, kept on the phone. */
export function useLibrary(): Library {
  return useSyncExternalStore(subscribe, () => state, () => state);
}

/** Saves or removes a story; returns whether it is saved now. */
export function toggleSaved(id: string): boolean {
  const saved = state.saved.includes(id);
  set({ ...state, saved: saved ? state.saved.filter((s) => s !== id) : [id, ...state.saved] });
  return !saved;
}

export function markRead(id: string) {
  if (state.read.includes(id)) return;
  set({ ...state, read: [...state.read, id] });
}
