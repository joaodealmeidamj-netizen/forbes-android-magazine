import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system/legacy";
import * as ImagePicker from "expo-image-picker";
import { useSyncExternalStore } from "react";

import { isSignedIn } from "./account";
import { holdLock } from "./appLock";
import * as api from "./api.gen";

// The profile photo is kept on this phone: a copy of the chosen picture inside the app, so it stays even if the
// original is deleted from the gallery.
const KEY = "omnia.avatar.v1";

let uri: string | null = null;
const listeners = new Set<() => void>();
const publish = (next: string | null) => {
  uri = next;
  listeners.forEach((l) => l());
};

AsyncStorage.getItem(KEY)
  .then((saved) => saved && publish(saved))
  .catch(() => {});

export function useAvatar(): string | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => uri,
    () => uri,
  );
}

const MIMES = ["image/jpeg", "image/png", "image/webp"];
const byExtension: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };

/** Saves a picture as the profile photo, and on the server too when there is an account. */
async function applyAvatar(source: { uri: string; mime?: string | null; size?: number | null }) {
  const mime = source.mime && MIMES.includes(source.mime) ? source.mime : byExtension[(source.uri.split("?")[0].split(".").pop() ?? "").toLowerCase()];
  // With an account the photo also goes to the server, so it shows on the posts and comments. If that fails nothing changes.
  if (isSignedIn()) {
    if (!mime) throw new Error("Escolhe uma imagem JPEG, PNG ou WebP.");
    const size = source.size ?? (await FileSystem.getInfoAsync(source.uri).then((i) => (i.exists ? i.size : 1)).catch(() => 1));
    const ticket = await api.createAvatarUpload({ mime: mime as "image/jpeg" | "image/png" | "image/webp", size: size || 1 });
    const sent = await FileSystem.uploadAsync(ticket.url, source.uri, {
      httpMethod: "PUT",
      uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
      headers: { "content-type": mime, "x-upsert": "false" },
    });
    if (sent.status >= 300) throw new Error("upload");
    await api.setMyAvatar({ path: ticket.path });
  }
  const dir = `${FileSystem.documentDirectory ?? ""}perfil/`;
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  // A new name each time, so the picture on screen refreshes.
  const target = `${dir}foto-${Date.now()}.jpg`;
  await FileSystem.copyAsync({ from: source.uri, to: target });
  if (uri) FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
  await AsyncStorage.setItem(KEY, target);
  publish(target);
}

/** Opens the gallery, lets the person crop the picture to a square and keeps it as the profile photo. False when they cancelled. */
export async function pickAvatar(): Promise<boolean> {
  holdLock();
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.9, allowsMultipleSelection: false });
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return false;
  await applyAvatar({ uri: asset.uri, mime: asset.mimeType, size: asset.fileSize });
  return true;
}

/** An image that is already on the phone, chosen from the file menu. */
export async function setAvatarFromFile(path: string, mime?: string | null): Promise<void> {
  await applyAvatar({ uri: /^[a-z]+:/i.test(path) ? path : `file://${path}`, mime });
}

export async function removeAvatar() {
  if (isSignedIn()) await api.removeMyAvatar().catch(() => {});
  if (uri) await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
  await AsyncStorage.removeItem(KEY);
  publish(null);
}
