import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";
import { Platform } from "react-native";

// Until the Omnia Cloud server exists, the account lives on this phone only: the name and phone number are kept
// in the phone's secure storage, and the password and the cloud code only as a salted hash, never as typed.
// The Omnia ID is the one the Cloud already shows (see lib/cloud.ts).

export type Account = { name: string; phone: string; createdAt: number };
type Secret = { salt: string; hash: string };

type State = { loaded: boolean; account: Account | null; signedIn: boolean; hasCloudCode: boolean };

const ACCOUNT_KEY = "omnia.account";
const PASSWORD_KEY = "omnia.account.password";
const CODE_KEY = "omnia.cloud.code";
const SESSION_KEY = "omnia.session";

const MAX_TRIES = 5;
const LOCK_SECONDS = 60;
const ROUNDS = 300;

// Secure storage is not available on the web preview, where plain storage stands in.
const secure = Platform.OS !== "web";
const read = (key: string) => (secure ? SecureStore.getItemAsync(key) : AsyncStorage.getItem(key));
const write = (key: string, value: string) => (secure ? SecureStore.setItemAsync(key, value) : AsyncStorage.setItem(key, value));
const erase = (key: string) => (secure ? SecureStore.deleteItemAsync(key) : AsyncStorage.removeItem(key));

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

Promise.all([read(ACCOUNT_KEY), read(CODE_KEY), AsyncStorage.getItem(SESSION_KEY)])
  .then(([account, code, session]) => set({ loaded: true, account: account ? (JSON.parse(account) as Account) : null, hasCloudCode: Boolean(code), signedIn: Boolean(account) && session === "1" }))
  .catch(() => set({ loaded: true }));

// ── Secrets ─────────────────────────────────────────────────

async function digest(salt: string, secret: string): Promise<string> {
  let value = `${salt}:${secret}`;
  for (let i = 0; i < ROUNDS; i++) value = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, value);
  return value;
}

async function seal(secret: string): Promise<Secret> {
  const salt = Array.from(await Crypto.getRandomBytesAsync(16), (b) => b.toString(16).padStart(2, "0")).join("");
  return { salt, hash: await digest(salt, secret) };
}

async function matches(key: string, secret: string): Promise<boolean> {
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

async function guarded(scope: string, test: () => Promise<boolean>): Promise<Check> {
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

export async function createAccount(name: string, phone: string, password: string): Promise<void> {
  const account: Account = { name: name.trim(), phone: phoneDigits(phone), createdAt: Date.now() };
  await write(ACCOUNT_KEY, JSON.stringify(account));
  await write(PASSWORD_KEY, JSON.stringify(await seal(password)));
  await AsyncStorage.setItem(SESSION_KEY, "1");
  set({ account, signedIn: true });
}

/** `who` is the phone number or the Omnia ID; `omniaId` is this phone's own ID. */
export async function signIn(who: string, password: string, omniaId: string): Promise<Check | "none" | "unknown"> {
  if (!state.account) return "none";
  const text = who.trim().toUpperCase();
  const isId = /^OMN/.test(text.replace(/[^A-Z0-9]/g, ""));
  const code = text.replace(/[^A-Z0-9]/g, "").replace(/^OMN/, "");
  const known = isId ? `OMN-${code}` === omniaId : phoneDigits(who) === state.account.phone;
  if (!known) return "unknown";
  const answer = await guarded("password", () => matches(PASSWORD_KEY, password));
  if (answer === "ok") {
    await AsyncStorage.setItem(SESSION_KEY, "1");
    set({ signedIn: true });
  }
  return answer;
}

export async function signOut(): Promise<void> {
  await AsyncStorage.removeItem(SESSION_KEY);
  set({ signedIn: false });
}

/** Whether `password` is the account's, for sensitive steps such as forgetting the cloud code. */
export const checkPassword = (password: string) => guarded("password", () => matches(PASSWORD_KEY, password));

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

/** Whether an account exists on this phone. */
export const accountExists = () => state.account !== null;
