import { Image } from "expo-image";
import { type ReactNode, useEffect, useState } from "react";
import type { ImageStyle, StyleProp } from "react-native";

import type { MediaFile } from "@/lib/device";
import { type LibraryKind, mediaLibrary } from "@/lib/storage";

const cache = new Map<string, string | null>();
const waiting: (() => void)[] = [];
let running = 0;

// A few thumbnails at a time, so a long list does not choke the phone.
function limited<T>(job: () => Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const run = () => {
      running++;
      job()
        .then(resolve, reject)
        .finally(() => {
          running--;
          waiting.shift()?.();
        });
    };
    if (running < 4) run();
    else waiting.push(run);
  });
}

/**
 * The real thumbnail of a photo, video or song's cover, made by Android and kept in the app's cache.
 * Shows `fallback` while it loads and when the file has no picture (a song without cover art).
 */
export function Thumb({ file, kind, size = 256, style, fallback }: { file: MediaFile; kind: Exclude<LibraryKind, "documents">; size?: number; style: StyleProp<ImageStyle>; fallback?: ReactNode }) {
  const id = `${kind}-${file.key}-${size}`;
  const [uri, setUri] = useState<string | null | undefined>(() => (mediaLibrary ? cache.get(id) : kind === "audio" ? null : file.uri));

  useEffect(() => {
    const library = mediaLibrary;
    if (!library) return setUri(kind === "audio" ? null : file.uri);
    if (cache.has(id)) return setUri(cache.get(id));
    let current = true;
    setUri(undefined);
    limited(() => library.thumbnail(file.uri, kind, file.key, size))
      .catch(() => null)
      .then((made) => {
        cache.set(id, made);
        if (current) setUri(made);
      });
    return () => {
      current = false;
    };
  }, [id, file.uri, file.key, kind, size]);

  if (!uri) return <>{fallback ?? null}</>;
  return <Image source={{ uri }} contentFit="cover" recyclingKey={id} style={style} />;
}
