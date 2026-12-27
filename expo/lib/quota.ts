// Every Starbook Cloud account has 500 MB free. The server enforces the same number
// (public.limite_nuvem); this file is what the phone shows and checks before a transfer.

/** The free space of one account, in bytes. */
export const FREE_BYTES = 500 * 1024 * 1024;

/** How much of the account's space a list of files takes. */
export const usedBytes = (files: readonly { size: number }[]) => files.reduce((sum, f) => sum + Math.max(0, f.size), 0);

/** What is still free; never below zero. */
export const freeBytes = (used: number) => Math.max(0, FREE_BYTES - used);

/** True when a file of `size` bytes still fits in the account. */
export const fits = (used: number, size: number) => used + Math.max(0, size) <= FREE_BYTES;

/** How full the account is, from 0 to 1. */
export const fullness = (used: number) => Math.min(1, Math.max(0, used) / FREE_BYTES);

/** "0 MB", "340 KB", "12,3 MB", "500 MB". */
export function spaceText(bytes: number): string {
  if (bytes <= 0) return "0 MB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  const mb = bytes / 1024 / 1024;
  return `${Number.isInteger(mb) ? mb : mb.toFixed(1).replace(".", ",")} MB`;
}
