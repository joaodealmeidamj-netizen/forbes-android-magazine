import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import { createFolder, deleteEntries, internalRoot, listFolder, moveEntries, storageAvailable } from "./storage";

// The trash: what is deleted waits here for 30 days before it disappears for good. It is a hidden folder
// on the phone's own storage, so moving a file in and out is quick and the Gallery does not show it.
export const TRASH_DAYS = 30;
const TRASH_NAME = ".OmniaLixo";
const KEY = "omnia.trash.v1";
const DAY = 24 * 60 * 60 * 1000;

export type TrashItem = { id: string; name: string; original: string; path: string; isDirectory: boolean; size: number; trashedAt: number };
export type TrashInput = { path: string; name: string; isDirectory: boolean; size: number };

const parentOf = (path: string) => path.slice(0, path.lastIndexOf("/")) || "/";

async function readRecords(): Promise<TrashItem[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as TrashItem[]) : [];
  } catch {
    return [];
  }
}

const writeRecords = (items: TrashItem[]) => AsyncStorage.setItem(KEY, JSON.stringify(items));

async function trashFolder(): Promise<string> {
  const root = await internalRoot();
  try {
    await createFolder(root, TRASH_NAME);
  } catch {
    // It already exists.
  }
  return `${root}/${TRASH_NAME}`;
}

/** Days left before an item disappears for good. */
export const daysLeft = (item: TrashItem) => Math.max(0, TRASH_DAYS - Math.floor((Date.now() - item.trashedAt) / DAY));

/** Moves files and folders into the trash, one by one, so each one that got there is recorded even if a later one fails. */
export async function moveToTrash(items: TrashInput[]): Promise<number> {
  const folder = await trashFolder();
  const records = await readRecords();
  let moved = 0;
  try {
    for (const item of items) {
      const [path] = await moveEntries([item.path], folder);
      records.push({
        id: `${Date.now()}-${moved}-${Math.random().toString(36).slice(2, 8)}`,
        name: item.name,
        original: item.path,
        path,
        isDirectory: item.isDirectory,
        size: item.size,
        trashedAt: Date.now(),
      });
      moved++;
    }
  } finally {
    await writeRecords(records);
  }
  return moved;
}

/** What is in the trash now. Items whose file is gone (removed from outside the app) are forgotten. */
export async function loadTrash(): Promise<TrashItem[]> {
  const records = await readRecords();
  if (records.length === 0 || !storageAvailable) return records;
  try {
    const listing = await listFolder(`${await internalRoot()}/${TRASH_NAME}`);
    const present = new Set(listing.map((e) => e.path));
    const kept = records.filter((r) => present.has(r.path));
    if (kept.length !== records.length) await writeRecords(kept);
    return kept;
  } catch {
    return records;
  }
}

/** Puts an item back where it was. If that folder no longer exists it goes to the internal storage instead. */
export async function restoreFromTrash(item: TrashItem): Promise<string> {
  let destination = parentOf(item.original);
  try {
    await moveEntries([item.path], destination);
  } catch {
    destination = await internalRoot();
    await moveEntries([item.path], destination);
  }
  await writeRecords((await readRecords()).filter((r) => r.id !== item.id));
  return destination;
}

export async function deleteForever(items: TrashItem[]): Promise<void> {
  if (items.length === 0) return;
  await deleteEntries(items.map((i) => i.path));
  const gone = new Set(items.map((i) => i.id));
  await writeRecords((await readRecords()).filter((r) => !gone.has(r.id)));
}

/** Removes what has been in the trash for more than 30 days. Runs when the app opens. */
export async function purgeExpired(): Promise<void> {
  const expired = (await readRecords()).filter((r) => Date.now() - r.trashedAt >= TRASH_DAYS * DAY);
  await deleteForever(expired);
}

export function useTrash() {
  const [items, setItems] = useState<TrashItem[] | null>(null);
  const reload = useCallback(async () => setItems((await loadTrash()).sort((a, b) => b.trashedAt - a.trashedAt)), []);
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );
  return { items, reload };
}
