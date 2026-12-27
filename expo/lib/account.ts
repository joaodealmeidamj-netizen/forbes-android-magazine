import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";
import { AppState, Platform } from "react-native";

import { getMyProfile, setMyName } from "./api.gen";
import { rememberAccount } from "./accounts";
import { clearCloudAccount, refreshCloud, sameId, setMyId } from "./cloud";
import { createCloudAccount, signInToCloud, signOutOfCloud } from "./contaNuvem";
import { supabase } from "./supabase";

// The account lives on the Starbook Cloud server (Lovable Cloud): phone number + password, see lib/contaNuvem.ts.
// This phone keeps the session, a copy of the profile (name, number, Starbook ID) to show without waiting for the
// network, and the cloud code, only as a salted hash, never as typed.

export type Account = { name: string; phone: string; createdAt: number; omniaId?: string; birthDate?: string; gender?: string };
type Secret = { salt: string; hash: string };

type State = { loaded: boolean; account: Account | null; signedIn: boolean; hasCloudCode: boolean };

const ACCOUNT_KEY = "omnia.account";
const CODE_KEY = "omnia.cloud.code";
// Kept on the phone while someone is signed in, so a start without internet does not look like a signed-out phone.
const SESSION_KEY = "omnia.session";

const MAX_TRIES = 5;
const LOCK_SECONDS = 60;
const ROUNDS = 300;

// Secure storage is not available on the web preview, where plain storage stands in.
const secure = Platform.OS !== "web";
export const read = (key: string) => (secure ? SecureStore.getItemAsync(key) : AsyncStorage.getItem(key));
export const write = (key: string, value: string) => (secure ? SecureStore.setItemAsync(key, value) : AsyncStorage.setItem(key, value));
export const erase = (key: string) => (secure ? SecureStore.deleteItemAsync(key) : AsyncStorage.removeItem(key));

let state: State = { loaded: false, account: null, signedIn: false, hasCloudCode: false };
const listeners = new Set<() => void>();
function set(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

export function useAccount(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

/** Changes the name shown on the person's posts and comments, on the server and in the copy kept on the phone. */
export async function setDisplayName(name: string): Promise<void> {
  const profile = await setMyName({ name });
  if (!state.account) return;
  const account: Account = { ...state.account, name: profile.name };
  await write(ACCOUNT_KEY, JSON.stringify(account));
  set({ account });
}

/** Reads the profile from the server, keeps a copy on the phone and loads the account's cloud files. */
let loading: Promise<void> | null = null;
function loadProfile(): Promise<void> {
  loading ??= (async () => {
    try {
      const profile = await getMyProfile();
      // The server does not hand back the date of birth or the gender yet: the copy on the phone keeps what was typed.
      const before = state.account;
      const account: Account = { name: profile.name, phone: phoneDigits(profile.phone), createdAt: Date.parse(profile.createdAt), omniaId: profile.omniaId, birthDate: before?.birthDate, gender: before?.gender };
      await write(ACCOUNT_KEY, JSON.stringify(account));
      set({ account });
      rememberAccount(account);
      setMyId(profile.omniaId);
      await refreshCloud();
    } catch {
      // No network: the copy kept on the phone goes on showing, and the next opening tries again.
    } finally {
      loading = null;
    }
  })();
  return loading;
}

// Like WhatsApp, the account stays on the phone: opening the app without internet (or with a weak connection)
// never signs anyone out. Only "Terminar sessão", or the server refusing the session for good, does.
const markSignedIn = () => void write(SESSION_KEY, "1").catch(() => {});
const markSignedOut = () => void erase(SESSION_KEY).catch(() => {});

Promise.all([
  read(ACCOUNT_KEY),
  read(CODE_KEY),
  read(SESSION_KEY).catch(() => null),
  // Without internet the session cannot be renewed and this answers "no session" even though one is saved.
  supabase.auth.getSession().then(({ data }) => Boolean(data.session)).catch(() => false),
])
  .then(([account, code, flag, live]) => {
    const saved = account ? (JSON.parse(account) as Account) : null;
    const signedIn = live || (flag === "1" && saved !== null);
    set({ loaded: true, account: saved, hasCloudCode: Boolean(code), signedIn });
    if (signedIn) {
      if (live && flag !== "1") markSignedIn();
      void loadProfile();
    }
  })
  .catch(() => set({ loaded: true }));

supabase.auth.onAuthStateChange((event, session) => {
  if (!state.loaded) return;
  // A missing session while renewing (no internet) is not a sign-out: only an explicit SIGNED_OUT is.
  if (event === "SIGNED_OUT") {
    markSignedOut();
    if (!state.signedIn) return;
    set({ signedIn: false });
    clearCloudAccount();
    return;
  }
  if (!session) return;
  markSignedIn();
  if (state.signedIn) return;
  set({ signedIn: true });
  // Deferred: asking the server from inside this callback would wait on the session it is still writing.
  setTimeout(() => void loadProfile(), 0);
});

// Back in the app (or back online): the profile is read again, quietly, so what the phone shows catches up.
AppState.addEventListener("change", (next) => {
  if (next === "active" && state.loaded && state.signedIn) void loadProfile();
});

/** Whether someone is signed in to the Starbook Cloud on this phone. */
export const isSignedIn = () => state.signedIn;

// ── Secrets ─────────────────────────────────────────────────

async function digest(salt: string, secret: string): Promise<string> {
  let value = `${salt}:${secret}`;
  for (let i = 0; i < ROUNDS; i++) value = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, value);
  return value;
}

export async function seal(secret: string): Promise<Secret> {
  const salt = Array.from(await Crypto.getRandomBytesAsync(16), (b) => b.toString(16).padStart(2, "0")).join("");
  return { salt, hash: await digest(salt, secret) };
}

export async function matches(key: string, secret: string): Promise<boolean> {
  const raw = await read(key);
  if (!raw) return false;
  const saved = JSON.parse(raw) as Secret;
  return (await digest(saved.salt, secret)) === saved.hash;
}

// Wrong tries are counted for the whole app session: five wrong, and one minute's wait.
const tries = new Map<string, { wrong: number; until: number }>();

export type Check = "ok" | "wrong" | "locked";

/** Seconds left before another try is allowed; 0 when open. */
export function lockedFor(scope: string): number {
  const t = tries.get(scope);
  return t && t.until > Date.now() ? Math.ceil((t.until - Date.now()) / 1000) : 0;
}

/** Tries left before the wait. */
export const triesLeft = (scope: string) => MAX_TRIES - (tries.get(scope)?.wrong ?? 0);

export async function guarded(scope: string, test: () => Promise<boolean>): Promise<Check> {
  if (lockedFor(scope)) return "locked";
  if (await test()) {
    tries.delete(scope);
    return "ok";
  }
  const wrong = (tries.get(scope)?.wrong ?? 0) + 1;
  if (wrong >= MAX_TRIES) {
    tries.set(scope, { wrong: 0, until: Date.now() + LOCK_SECONDS * 1000 });
    return "locked";
  }
  tries.set(scope, { wrong, until: 0 });
  return "wrong";
}

// ── Account ─────────────────────────────────────────────────

/** Only the digits, without Angola's +244 in front: "+244 923 456 789" and "923456789" are the same number. */
export const phoneDigits = (text: string) => text.replace(/\D/g, "").replace(/^(00)?244(?=\d{9}$)/, "");

export const validPhone = (text: string) => /^9\d{8}$/.test(phoneDigits(text));

/** 0 (empty) to 4 (strong): length, mixed case, digits and symbols each add one. */
export function passwordStrength(password: string): number {
  if (!password) return 0;
  const score = [password.length >= 8, /[a-z]/.test(password) && /[A-Z]/.test(password), /\d/.test(password), /[^A-Za-z0-9]/.test(password) || password.length >= 12].filter(Boolean).length;
  return password.length < 6 ? Math.min(score, 1) : Math.max(score, 1);
}

/** Creates the account on the server and signs in. Throws with the reason, in plain words, when it cannot. */
export async function createAccount(name: string, phone: string, password: string, more: { birthDate?: string; gender?: string } = {}): Promise<void> {
  const made = await createCloudAccount({ name, phone: phoneDigits(phone), password, ...more });
  if (!made.ok) throw new Error(made.error);
  markSignedIn();
  set({ signedIn: true, account: { name: name.trim(), phone: phoneDigits(phone), createdAt: Date.now(), ...more } });
  await loadProfile();
}

/** One try against the server, counted like every other wrong password. */
async function tryPassword(phone: string, password: string): Promise<Check | "offline"> {
  if (lockedFor("password")) return "locked";
  const answer = await signInToCloud({ phone, password });
  if (answer.ok) {
    tries.delete("password");
    return "ok";
  }
  if (answer.reason !== "invalid") return "offline";
  return guarded("password", async () => false);
}

/**
 * `who` is the phone number or the Starbook ID. The ID only works on a phone that already knows whose it is
 * (the last account used here): the server never tells a stranger which number an ID belongs to.
 */
export async function signIn(who: string, password: string, _omniaId?: string): Promise<Check | "unknown" | "unknown-id" | "offline"> {
  const text = who.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  let phone: string;
  if (/^OMN/.test(text)) {
    if (!state.account?.omniaId || !sameId(text, state.account.omniaId)) return "unknown-id";
    phone = state.account.phone;
  } else {
    if (!validPhone(who)) return "unknown";
    phone = phoneDigits(who);
  }
  const answer = await tryPassword(phone, password);
  if (answer === "ok") {
    markSignedIn();
    set({ signedIn: true });
    await loadProfile();
  }
  return answer;
}

export async function signOut(): Promise<void> {
  markSignedOut();
  await signOutOfCloud().catch(() => {});
  set({ signedIn: false });
  clearCloudAccount();
}

/** Whether `password` is the account's, for sensitive steps such as forgetting the cloud code. */
export async function checkPassword(password: string): Promise<Check> {
  if (!state.account) return "wrong";
  const answer = await tryPassword(state.account.phone, password);
  return answer === "offline" ? "wrong" : answer;
}

// ── Cloud code ──────────────────────────────────────────────

export const CODE_LENGTH = 6;

export async function setCloudCode(code: string): Promise<void> {
  await write(CODE_KEY, JSON.stringify(await seal(code)));
  tries.delete("code");
  set({ hasCloudCode: true });
}

export const checkCloudCode = (code: string) => guarded("code", () => matches(CODE_KEY, code));

/** Whether a cloud code was made already. */
export const cloudCodeSet = () => state.hasCloudCode;

/** Whether this phone knows an Starbook account (someone signed in here before). */
export const accountExists = () => state.account !== null;
