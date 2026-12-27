import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import { type KnownAccount, removeAccount, upsertAccount } from "./accountList";

export type { KnownAccount };

const KEY = "omnia.accounts";

let list: KnownAccount[] = [];
const listeners = new Set<() => void>();
const set = (next: KnownAccount[]) => {
  list = next;
  void AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  listeners.forEach((l) => l());
};

AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (!raw) return;
    const saved: unknown = JSON.parse(raw);
    if (!Array.isArray(saved)) return;
    // Whatever was added before the saved list was read stays on top of it.
    const keep = list;
    list = saved.filter((a): a is KnownAccount => Boolean(a) && typeof a.phone === "string" && typeof a.name === "string");
    for (const a of [...keep].reverse()) list = upsertAccount(list, a, a.lastUsed);
    listeners.forEach((l) => l());
  })
  .catch(() => {});

/** Remembers an account that signed in on this phone, to offer it in the account list. */
export const rememberAccount = (account: { phone: string; name: string; omniaId?: string }) => set(upsertAccount(list, account, Date.now()));

export const forgetAccount = (phone: string) => set(removeAccount(list, phone));

export function useKnownAccounts(): KnownAccount[] {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => list,
  );
}
