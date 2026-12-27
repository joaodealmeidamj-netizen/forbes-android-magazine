import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system/legacy";
import { type ComponentRef, createRef, useSyncExternalStore } from "react";
import { Platform, type View } from "react-native";

// "Abas": several Starbooks open at once, each keeping its own place. The app has one navigation, so each aba keeps a
// copy of where it was (the screens and their order) and, when the person switches, that copy is put back. A picture
// of the screen goes with it, for the card. What is typed and where a list was scrolled to are not kept.
//
// An anonymous aba is the same, with a promise made on the phone: what it publishes shows as "Anónimo", it keeps no
// copy on disk, and everything of it is deleted when it is closed. It is not a second sign-in: the server still knows
// the account is asking, and the screen says so.

type Snap = { index?: number; routes: { name: string; params?: object; state?: Snap }[] };

export type Aba = { id: string; anonymous: boolean; title: string; state: Snap | null; preview: string | null };
type Store = { loaded: boolean; tabs: Aba[]; activeId: string; open: boolean };

const KEY = "omnia.abas";
const HOME: Snap = { index: 0, routes: [{ name: "(tabs)" }] };

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const blank = (anonymous = false): Aba => ({ id: newId(), anonymous, title: "Início", state: null, preview: null });

const first = blank();
let store: Store = { loaded: false, tabs: [first], activeId: first.id, open: false };
const listeners = new Set<() => void>();
function set(next: Partial<Store>) {
  store = { ...store, ...next };
  listeners.forEach((l) => l());
}

export function useAbas(): Store {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => store,
    () => store,
  );
}

/** Whether the aba in front is an anonymous one, for code that is not a component. */
export const inAnonymousAba = () => Boolean(store.tabs.find((t) => t.id === store.activeId)?.anonymous);

/** The same, for a screen: it redraws when the person goes to another aba. */
export const useAnonymousAba = () => {
  const { tabs, activeId } = useAbas();
  return Boolean(tabs.find((t) => t.id === activeId)?.anonymous);
};

// ── What is kept ────────────────────────────────────────────

let saveTimer: ReturnType<typeof setTimeout> | undefined;
/** The normal abas are kept on the phone, so they are still there next time. Anonymous ones never are. */
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const keep = store.tabs.filter((t) => !t.anonymous);
    AsyncStorage.setItem(KEY, JSON.stringify({ tabs: keep, activeId: keep.some((t) => t.id === store.activeId) ? store.activeId : keep[0]?.id })).catch(() => {});
  }, 400);
}

AsyncStorage.getItem(KEY)
  .then((raw) => {
    const saved = raw ? (JSON.parse(raw) as { tabs?: Aba[]; activeId?: string }) : null;
    const tabs = (saved?.tabs ?? []).filter((t) => t && typeof t.id === "string" && !t.anonymous).map((t) => ({ ...t, anonymous: false, preview: t.preview ?? null, state: t.state ?? null, title: t.title || "Início" }));
    if (!tabs.length) return set({ loaded: true });
    // The app opens on its first page, so the aba that was in front starts there; the others keep their place.
    const active = tabs.find((t) => t.id === saved?.activeId) ?? tabs[0];
    active.state = null;
    active.title = "Início";
    set({ loaded: true, tabs, activeId: active.id });
  })
  .catch(() => set({ loaded: true }));

// ── Following the navigation ────────────────────────────────

type NavRef = {
  isReady: () => boolean;
  getRootState: () => unknown;
  resetRoot: (state: never) => void;
};
let navRef: NavRef | null = null;
let restoring = false;
export const setNavigationRef = (ref: NavRef | null) => {
  navRef = ref;
};

const NAMES: Record<string, string> = {
  index: "Início",
  ficheiros: "Ficheiros",
  perfil: "Perfil",
  pesquisa: "Pesquisa",
  "publicacao/[id]": "Publicação",
  "comunidade/[id]": "Comunidade",
  "pasta/[id]": "Pasta",
  "ver/[tipo]": "Leitor",
  notificacoes: "Notificações",
  bloqueio: "Bloqueio da app",
  criar: "Nova publicação",
  "nova-publicacao": "Nova publicação",
  guardados: "Guardados",
  explorar: "Explorador",
  lixo: "Lixo",
  limpeza: "Limpeza",
  amigos: "Amigos",
  unidades: "Unidades",
  politica: "Política",
  privacidade: "Privacidade",
  numero: "Entrar",
  entrar: "Entrar",
  "criar-conta": "Criar conta",
  partilhado: "Conteúdo partilhado",
};

/** The name of the screen an aba is on: the deepest one that is open. */
function titleOf(state: Snap | null | undefined): string {
  let node = state;
  let name = "";
  while (node?.routes?.length) {
    const route = node.routes[node.index ?? node.routes.length - 1];
    if (!route) break;
    name = route.name;
    node = route.state;
  }
  return NAMES[name] ?? (name ? name.replace(/\/\[.*$/, "") : "Início");
}

/** Called when the navigation changes: the aba in front remembers where it is. */
export function noteNavigation() {
  if (restoring || !navRef?.isReady()) return;
  const active = store.tabs.find((t) => t.id === store.activeId);
  if (!active) return;
  const state = navRef.getRootState() as Snap | undefined;
  if (!state) return;
  active.state = JSON.parse(JSON.stringify(state)) as Snap;
  const title = titleOf(state);
  if (title !== active.title) {
    active.title = title;
    set({ tabs: [...store.tabs] });
  }
  save();
}

// ── The picture on each card ────────────────────────────────

/** The view the picture is taken of: the whole app, under the tab bar. */
export const captureRoot = createRef<ComponentRef<typeof View>>();

let shot: typeof import("react-native-view-shot") | null = null;
if (Platform.OS !== "web") {
  try {
    shot = require("react-native-view-shot");
  } catch {
    shot = null; // a build made before the module was added simply has no pictures
  }
}

/** Deletes a picture kept as a file. An anonymous aba keeps its picture only in memory, so there is nothing to delete. */
const remove = (uri: string | null) => (uri?.startsWith("file:") ? FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {}) : undefined);

/** Takes a picture of what the aba in front shows, for its card. */
async function snapshot(): Promise<void> {
  const active = store.tabs.find((t) => t.id === store.activeId);
  if (!active || !shot || !captureRoot.current) return;
  try {
    const uri = await shot.captureRef(captureRoot, { format: "jpg", quality: 0.6, width: 360, result: active.anonymous ? "data-uri" : "tmpfile" });
    const old = active.preview;
    active.preview = uri;
    if (old && old !== uri) void remove(old);
    set({ tabs: [...store.tabs] });
    save();
  } catch {
    // no picture this time: the card shows its title only
  }
}

// ── What the person can do ──────────────────────────────────

/** Puts the screens of an aba back on screen. A copy that no longer fits falls back to the first page. */
function show(aba: Aba) {
  if (!navRef?.isReady()) return;
  restoring = true;
  try {
    navRef.resetRoot((aba.state ?? HOME) as never);
  } catch {
    try {
      aba.state = null;
      aba.title = "Início";
      navRef.resetRoot(HOME as never);
    } catch {
      // the navigation is not ready; nothing to put back
    }
  }
  // After the screens have settled, the navigation is followed again.
  setTimeout(() => {
    restoring = false;
    noteNavigation();
  }, 450);
}

export async function openSwitcher() {
  if (store.open) return;
  await snapshot();
  set({ open: true });
}

export const closeSwitcher = () => set({ open: false });

/** A new aba on the first page, in front. The one that was in front stays as it was. */
export async function newAba(anonymous = false) {
  await snapshot();
  const aba = blank(anonymous);
  set({ tabs: [...store.tabs, aba], activeId: aba.id, open: false });
  show(aba);
  save();
}

export async function switchTo(id: string) {
  const target = store.tabs.find((t) => t.id === id);
  if (!target) return;
  if (id !== store.activeId) {
    await snapshot();
    set({ activeId: id, open: false });
    show(target);
    save();
  } else set({ open: false });
}

/** Closes one aba. If it was the one in front, the one next to it comes forward. Nothing of an anonymous one stays. */
export function closeAba(id: string) {
  const index = store.tabs.findIndex((t) => t.id === id);
  if (index < 0) return;
  const gone = store.tabs[index];
  void remove(gone.preview);
  const rest = store.tabs.filter((t) => t.id !== id);
  if (!rest.length) return void closeAll();
  if (id === store.activeId) {
    const next = rest[Math.min(index, rest.length - 1)];
    set({ tabs: rest, activeId: next.id });
    show(next);
  } else set({ tabs: rest });
  save();
}

/** Closes every aba and leaves one new one on the first page. */
export function closeAll() {
  store.tabs.forEach((t) => void remove(t.preview));
  const aba = blank();
  set({ tabs: [aba], activeId: aba.id, open: false });
  show(aba);
  save();
}
