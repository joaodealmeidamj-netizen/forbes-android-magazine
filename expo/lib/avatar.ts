import AsyncStorage from "@react-native-async-storage/async-storage";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import { useSyncExternalStore } from "react";

import { isSignedIn } from "./account";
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

/** Lets the person choose a picture and keeps it as the profile photo. False when they cancelled. */
export async function pickAvatar(): Promise<boolean> {
  const result = await DocumentPicker.getDocumentAsync({ type: "image/*", copyToCacheDirectory: true, multiple: false });
  if (result.canceled || !result.assets[0]) return false;
  const asset = result.assets[0];
  // With an account the photo also goes to the server, so it shows on the posts and comments. If that fails nothing changes.
  if (isSignedIn()) {
    const mime = asset.mimeType;
    if (mime !== "image/jpeg" && mime !== "image/png" && mime !== "image/webp") throw new Error("Escolhe uma imagem JPEG, PNG ou WebP.");
    const ticket = await api.createAvatarUpload({ mime, size: asset.size ?? 1 });
    const sent = await FileSystem.uploadAsync(ticket.url, asset.uri, {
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
  await FileSystem.copyAsync({ from: asset.uri, to: target });
  if (uri) FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
  await AsyncStorage.setItem(KEY, target);
  publish(target);
  return true;
}

export async function removeAvatar() {
  if (isSignedIn()) await api.removeMyAvatar().catch(() => {});
  if (uri) await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
  await AsyncStorage.removeItem(KEY);
  publish(null);
}
