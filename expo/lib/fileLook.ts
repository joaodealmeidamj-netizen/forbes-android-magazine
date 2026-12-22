import { router } from "expo-router";

import { shortDate } from "./device";
import { type Glyph, glyph } from "./folders";
import { showPanel } from "./panel";
import { friendly, openWithApp, type StorageEntry } from "./storage";

/** How a file of the phone looks in a list, and which reader opens it. Shared by search, cleaning and the trash. */
export type FileLook = { color: string; symbol: Glyph; reader?: "foto" | "video" | "musica" };

export function lookOf(entry: Pick<StorageEntry, "mime" | "isDirectory">): FileLook {
  if (entry.isDirectory) return { color: "#5b8def", symbol: glyph("folder.fill", "folder") };
  const mime = entry.mime ?? "";
  if (mime.startsWith("image/")) return { color: "#f0a020", symbol: glyph("photo.fill", "image"), reader: "foto" };
  if (mime.startsWith("video/")) return { color: "#e5484d", symbol: glyph("video.fill", "videocam"), reader: "video" };
  if (mime.startsWith("audio/")) return { color: "#8275e0", symbol: glyph("music.note", "music_note"), reader: "musica" };
  if (mime === "application/pdf" || mime.startsWith("text/") || mime.includes("document") || mime.includes("sheet") || mime.includes("presentation")) {
    return { color: "#2f86de", symbol: glyph("doc.text.fill", "description") };
  }
  return { color: "#8b93a1", symbol: glyph("doc.fill", "insert_drive_file") };
}

/** Opens a folder in the explorer, a photo, video or song in its reader, and any other file in the app the person picks. */
export function openEntry(entry: StorageEntry) {
  if (entry.isDirectory) {
    router.push({ pathname: "/explorar", params: { path: entry.path, title: entry.name } });
    return;
  }
  const { reader } = lookOf(entry);
  if (reader) {
    router.push({ pathname: "/ver/[tipo]", params: { tipo: reader, uri: `file://${entry.path}`, name: entry.name, date: shortDate(entry.modified) } });
    return;
  }
  try {
    openWithApp(entry.path, entry.mime);
  } catch (e) {
    showPanel({ icon: glyph("exclamationmark.triangle", "warning"), title: "Não foi possível abrir", text: friendly(e) });
  }
}
