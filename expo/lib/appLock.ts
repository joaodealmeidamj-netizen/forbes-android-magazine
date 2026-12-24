import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";
import { AppState, Platform } from "react-native";

import { checkPassword, erase, guarded, matches, seal, write } from "./account";
import { confirmWithBiometric } from "./biometric";

// The app lock: the Omnia asks for a code (or a fingerprint) when it opens, and when the person comes back after
// being away for a while. The code is kept only as a salted hash, never as typed, like the cloud code.

/** Seconds away before the lock closes again: 0 is as soon as the person leaves. */
export type LockDelay = 0 | 60 | 300;
export const DELAYS: { value: LockDelay; label: string }[] = [
  { value: 0, label: "Logo que saia da Omnia" },
  { value: 60, label: "Depois de 1 minuto" },
  { value: 300, label: "Depois de 5 minutos" },
];

type State = { loaded: boolean; enabled: boolean; finger: boolean; delay: LockDelay; locked: boolean };

const SETTINGS_KEY = "omnia.applock";
const CODE_KEY = "omnia.applock.code";
const SCOPE = "applock";

let state: State = { loaded: false, enabled: false, finger: false, delay: 60, locked: false };
const listeners = new Set<() => void>();
function set(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

export function useAppLock(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

/** Keeps what the person chose (not the code, and not whether it is locked right now). */
function save(next: Partial<Pick<State, "enabled" | "finger" | "delay">>) {
  set(next);
  AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify({ enabled: state.enabled, finger: state.finger, delay: state.delay })).catch(() => {});
}

AsyncStorage.getItem(SETTINGS_KEY)
  .then((raw) => {
    const saved = raw ? (JSON.parse(raw) as Partial<State>) : {};
    const delay = DELAYS.some((d) => d.value === saved.delay) ? (saved.delay as LockDelay) : 60;
    // Locked from the first moment when it was on: the app never shows before the code.
    set({ loaded: true, enabled: Boolean(saved.enabled), finger: Boolean(saved.finger), delay, locked: Boolean(saved.enabled) });
  })
  .catch(() => set({ loaded: true }));

// ── Closing again after being away ──────────────────────────

let leftAt = 0;
let holdUntil = 0;
let skipTrip = false;

/**
 * Call just before opening something outside the app (the gallery, the share sheet, Android's own dialogs): coming
 * back from it is not "leaving the Omnia", so it must not lock. It counts only for the next few seconds, so a hold
 * that never led out of the app cannot swallow a real leave later.
 */
export function holdLock() {
  if (state.enabled) holdUntil = Date.now() + 10_000;
}

if (Platform.OS !== "web") {
  AppState.addEventListener("change", (status) => {
    if (!state.loaded || !state.enabled) return;
    if (status === "background") {
      skipTrip = Date.now() < holdUntil;
      holdUntil = 0;
      leftAt = skipTrip ? 0 : Date.now();
      return;
    }
    if (status !== "active") return;
    const away = leftAt ? Date.now() - leftAt : 0;
    if (!skipTrip && leftAt && away >= state.delay * 1000 && !state.locked) set({ locked: true });
    skipTrip = false;
    leftAt = 0;
  });
}

// ── The code ────────────────────────────────────────────────

/** Whether `code` opens the lock; counts wrong tries like the other codes. */
export const checkLockCode = (code: string) => guarded(SCOPE, () => matches(CODE_KEY, code));

/** Whether the code is right. The lock screen then plays the "done" mark and calls `finishUnlock`. */
export const unlock = (code: string) => checkLockCode(code);

/** Opens the app, once the "done" mark has played. */
export const finishUnlock = () => set({ locked: false });

/** Asks for the fingerprint, when the person turned it on. True when it was confirmed. */
export async function unlockWithFinger(): Promise<boolean> {
  if (!state.enabled || !state.finger) return false;
  holdLock();
  return confirmWithBiometric("Abre a Omnia");
}

/** Turns the lock on with a first code. */
export async function turnOn(code: string): Promise<void> {
  await write(CODE_KEY, JSON.stringify(await seal(code)));
  save({ enabled: true });
}

/** A new code, for a lock that is already on. */
export async function changeCode(code: string): Promise<void> {
  await write(CODE_KEY, JSON.stringify(await seal(code)));
}

/** Turns the lock off and forgets the code. */
export async function turnOff(): Promise<void> {
  await erase(CODE_KEY);
  save({ enabled: false, finger: false });
  set({ locked: false });
}

/** For a forgotten code: the account password turns the lock off, and a new code can be made after. */
export async function resetWithPassword(password: string) {
  const answer = await checkPassword(password);
  if (answer === "ok") await turnOff();
  return answer;
}

export const setFinger = (on: boolean) => save({ finger: on });
export const setDelay = (delay: LockDelay) => save({ delay });
