import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

type State = { loaded: boolean; done: boolean };

const KEY = "omnia.onboarded";
let state: State = { loaded: false, done: false };
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  for (const notify of listeners) notify();
}

AsyncStorage.getItem(KEY)
  .then((raw) => set({ loaded: true, done: raw === "1" }))
  .catch(() => set({ loaded: true, done: false }));

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

/** Whether the welcome page was already seen on this phone (`loaded` is false until storage answers). */
export function useOnboarding(): State {
  return useSyncExternalStore(subscribe, () => state, () => state);
}

/** Marks the welcome page as seen, so it never shows again. */
export function finishOnboarding() {
  set({ loaded: true, done: true });
  AsyncStorage.setItem(KEY, "1").catch(() => {});
}
