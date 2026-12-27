import AsyncStorage from "@react-native-async-storage/async-storage";
import { colorScheme } from "nativewind";
import { useSyncExternalStore } from "react";

// How the app looks: follow the phone, or always light, or always dark. Kept on this phone.
export type Appearance = "system" | "light" | "dark";
export const APPEARANCES: { value: Appearance; label: string }[] = [
  { value: "system", label: "Automático (como o telemóvel)" },
  { value: "light", label: "Claro" },
  { value: "dark", label: "Escuro" },
];

const KEY = "omnia.appearance";
let current: Appearance = "system";
const listeners = new Set<() => void>();

const apply = (value: Appearance) => {
  current = value;
  colorScheme.set(value);
  listeners.forEach((l) => l());
};

AsyncStorage.getItem(KEY)
  .then((saved) => {
    if (saved === "light" || saved === "dark") apply(saved);
  })
  .catch(() => {});

export function setAppearance(value: Appearance) {
  apply(value);
  AsyncStorage.setItem(KEY, value).catch(() => {});
}

export function useAppearance(): Appearance {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => current,
    () => current,
  );
}
