import { useSyncExternalStore } from "react";

// One animation for every file action in the app: delete, copy, move, rename, restore, create.
// `withFx` shows it while the real job runs, and closes it a moment after the job is done.
export type FxKind = "delete" | "copy" | "move" | "rename" | "restore" | "create";
export type Fx = { kind: FxKind; label: string; count: number; done: boolean };

const WORDS: Record<FxKind, { doing: string; done: string }> = {
  delete: { doing: "A eliminar…", done: "Eliminado" },
  copy: { doing: "A copiar…", done: "Copiado" },
  move: { doing: "A mover…", done: "Movido" },
  rename: { doing: "A mudar o nome…", done: "Nome mudado" },
  restore: { doing: "A restaurar…", done: "Restaurado" },
  create: { doing: "A criar…", done: "Criado" },
};
export const fxWords = (kind: FxKind) => WORDS[kind];

let current: Fx | null = null;
const listeners = new Set<() => void>();
const publish = (next: Fx | null) => {
  current = next;
  listeners.forEach((l) => l());
};

export function useFx() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => current,
    () => current,
  );
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Runs `job` with the action animation on screen. The animation shows at least a moment, so it is always seen. */
export async function withFx<T>(kind: FxKind, label: string, count: number, job: () => Promise<T>): Promise<T> {
  // A second action while one is showing just waits for the first card to finish.
  while (current) await wait(80);
  publish({ kind, label, count, done: false });
  try {
    const [result] = await Promise.all([job(), wait(700)]);
    publish({ kind, label, count, done: true });
    await wait(650);
    return result;
  } finally {
    publish(null);
  }
}
