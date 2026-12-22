import { useSyncExternalStore } from "react";

import { cloudCodeSet } from "./account";

// The cloud code: asked every time something is saved to the cloud, as a phone asks for its passcode. The first time
// there is none, so the person makes one. Screens call `unlockCloud` and wait for a yes or a no.

export type PasscodeRequest = { reason: string; resolve: (ok: boolean) => void; startCreating: boolean };

let current: PasscodeRequest | null = null;
let lastUnlock = 0;
const listeners = new Set<() => void>();
const publish = (next: PasscodeRequest | null) => {
  current = next;
  listeners.forEach((l) => l());
};

export function usePasscodeRequest(): PasscodeRequest | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => current,
    () => current,
  );
}

/** Opens the code screen. Resolves true once the right code was typed (or a first code made), false when closed. */
export function unlockCloud(reason: string): Promise<boolean> {
  return new Promise((resolve) => {
    // One at a time: a second ask while the screen is open is refused.
    if (current) return resolve(false);
    publish({
      reason,
      startCreating: !cloudCodeSet(),
      resolve: (ok) => {
        if (ok) lastUnlock = Date.now();
        publish(null);
        resolve(ok);
      },
    });
  });
}

/** True for a couple of minutes after the code was typed, so picking a folder after it does not ask again. */
export const recentlyUnlocked = () => Date.now() - lastUnlock < 120_000;

