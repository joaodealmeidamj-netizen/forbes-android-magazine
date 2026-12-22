import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import Animated, { FadeIn, ZoomIn } from "react-native-reanimated";

import { Thumb } from "@/components/Thumb";
import { moodOf, MusicPlayer } from "@/components/MusicPlayer";
import { type PhotoItem, PhotoViewer } from "@/components/PhotoViewer";
import { VideoPlayer } from "@/components/VideoPlayer";
import { clock as clockText, fileExtension, type MediaFile, refreshLibrary, shortDate, sizeText, useDevice } from "@/lib/device";
import { glyph } from "@/lib/folders";
import { withFx } from "@/lib/actionFx";
import { showPanel } from "@/lib/panel";
import { isCloudPath, useCloud } from "@/lib/cloud";
import { deleteEntries, friendly, mediaLibrary, shareWithApps } from "@/lib/storage";
import { sendToCloud } from "@/lib/transfer";

// Photos, music and video open the real file of the phone. Documents open in another app.
// The reader is chosen by the file's type: /ver/foto, /ver/musica, /ver/video.

const icons = {
  info: glyph("info.circle", "info"),
  trash: glyph("trash", "delete"),
  sleep: glyph("moon.zzz", "bedtime"),
  note: glyph("music.note", "music_note"),
};

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace("/");
}

type Kind = "photos" | "videos" | "audio";

/** The real file behind a reader, when it comes from the phone's library. */
function useFile(uri: string | undefined, kind: Kind): MediaFile | undefined {
  const { photos, videos, music } = useDevice();
  const list = kind === "photos" ? photos : kind === "videos" ? videos : music;
  return useMemo(() => list.find((f) => f.uri === uri), [list, uri]);
}

/** Where the file is on the phone: from the library, or from the file address when it was opened from the file browser. */
const pathOf = (file: MediaFile | undefined, uri: string | undefined) => file?.path ?? (uri?.startsWith("file://") ? decodeURI(uri.slice(7)) : null);

const failed = (title: string, e: unknown) => showPanel({ icon: icons.info, title, text: friendly(e) });

/** The real details of a file: only what the phone knows about it. */
function showDetails(name: string, uri: string | undefined, file: MediaFile | undefined, date?: string) {
  const path = pathOf(file, uri);
  const lines: string[] = [];
  const format = (file?.mime ?? "").split("/")[1] || fileExtension(name);
  if (format) lines.push(`Formato: ${format.toUpperCase()}`);
  if (file?.size) lines.push(`Tamanho: ${sizeText(file.size)}`);
  if (file?.width && file.height) lines.push(`Medidas: ${file.width} × ${file.height} px`);
  if (file?.duration) lines.push(`Duração: ${clockText(file.duration)}`);
  if (file?.artist) lines.push(`Artista: ${file.artist}`);
  if (file?.album) lines.push(`Álbum: ${file.album}`);
  const when = file ? shortDate(file.createdAt) : date;
  if (when) lines.push(`Data: ${when}`);
  if (path) lines.push(`Local: ${path}`);
  showPanel({ icon: icons.info, title: name, text: lines.join("\n") || "O telefone não tem mais informação sobre este ficheiro." });
}

function shareFile(path: string | null, mime: string | null | undefined) {
  if (!path || !mediaLibrary) return;
  try {
    shareWithApps([path], mime ?? null);
  } catch (e) {
    failed("Não foi possível partilhar", e);
  }
}

/** Asks first, then deletes the real file from the phone; the libraries update by themselves. */
function deleteFile(path: string | null, name: string) {
  if (!path || !mediaLibrary) return;
  showPanel({
    icon: icons.trash,
    title: "Eliminar este ficheiro?",
    text: `"${name}" será eliminado do telefone.`,
    choices: [
      {
        label: "Eliminar",
        danger: true,
        onPress: () => {
          withFx("delete", name, 1, () => deleteEntries([path]))
            .then(() => {
              refreshLibrary();
              goBack();
            })
            .catch((e) => failed("Não foi possível eliminar", e));
        },
      },
    ],
  });
}

// ───────────────────────── Photo ─────────────────────────

function PhotoReader({ uri, name, date }: { uri: string; name?: string; date?: string }) {
  const { photos } = useDevice();
  const { folders } = useCloud();
  // Swiping goes through the phone's photos; a photo that is not in the library opens on its own.
  const items = useMemo<PhotoItem[]>(
    () => (photos.some((f) => f.uri === uri) ? photos.map((f) => ({ uri: f.uri, title: f.name, file: f })) : [{ uri, title: name ?? "" }]),
    [photos, uri, name],
  );
  // A cloud photo can be seen and its details read; changing it happens in the cloud.
  const canEdit = (item: PhotoItem) => Boolean(pathOf(item.file, item.uri) && mediaLibrary && !isCloudPath(pathOf(item.file, item.uri)));
  return (
    <PhotoViewer
      items={items}
      startUri={uri}
      date={date}
      canEdit={canEdit}
      onBack={goBack}
      onDetails={(item) => showDetails(item.title, item.uri, item.file, date)}
      onShare={(item) => shareFile(pathOf(item.file, item.uri), item.file?.mime)}
      onTransfer={(item) => sendToCloud({ path: pathOf(item.file, item.uri), name: item.title, mime: item.file?.mime }, folders)}
      onDelete={(item) => deleteFile(pathOf(item.file, item.uri), item.title)}
    />
  );
}

// ───────────────────────── Music ─────────────────────────

const stripExtension = (name?: string) => (name ? name.replace(/\.[^.]+$/, "") : undefined);

function MusicReader({ uri, name }: { uri: string; name?: string }) {
  const { music } = useDevice();
  const { folders } = useCloud();
  const file = useFile(uri, "audio");
  const player = useAudioPlayer({ uri }, { updateInterval: 500 });
  const status = useAudioPlayerStatus(player);
  const [shuffle, setShuffle] = useState(false);
  const [again, setAgain] = useState(false);
  // The sleep timer: the music stops after a time, or at the end of the song.
  const [sleep, setSleep] = useState<{ at: number } | "song" | null>(null);
  const [now, setNow] = useState(Date.now());

  // Plays as soon as it opens, also when the sound continues on silent.
  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
  }, []);
  useEffect(() => {
    player.play();
  }, [uri, player]);
  useEffect(() => {
    player.loop = again;
  }, [again, player]);

  const total = status.duration;
  const at = status.currentTime;
  const playing = status.playing;
  const toggle = () => (status.playing ? player.pause() : player.play());
  const seek = (to: number) => void player.seekTo(Math.max(0, Math.min(total, to)));

  const index = music.findIndex((m) => m.uri === uri);
  // A song that is not in the phone's library (from the cloud) plays on its own.
  const queue = index >= 0 ? music : [];
  const pick = (step: 1 | -1) => {
    if (!queue.length) return undefined;
    if (shuffle && queue.length > 1) {
      let at2 = index;
      while (at2 === index) at2 = Math.floor(Math.random() * queue.length);
      return queue[at2];
    }
    return queue[(Math.max(index, 0) + step + queue.length) % queue.length];
  };
  const go = (step: 1 | -1) => {
    const track = pick(step);
    if (track) router.setParams({ uri: track.uri, name: track.name });
  };
  // A finished song moves on to the next one, unless it repeats.
  useEffect(() => {
    if (!status.didJustFinish) return;
    if (sleep === "song") {
      setSleep(null);
      return;
    }
    if (!again) go(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status.didJustFinish]);
  const upNext = pick(1);

  const title = file?.title ?? stripExtension(name ?? file?.name) ?? "";
  // Only what the file's own tags say: no artist or album line when it has none.
  const byline = [file?.artist, file?.album].filter(Boolean).join(" · ");
  const path = pathOf(file, uri);
  const own = Boolean(path && mediaLibrary && !isCloudPath(path));

  useEffect(() => {
    if (sleep === null || sleep === "song") return;
    const stop = setTimeout(() => {
      player.pause();
      setSleep(null);
    }, Math.max(0, sleep.at - Date.now()));
    const clockTick = setInterval(() => setNow(Date.now()), 15000);
    setNow(Date.now());
    return () => {
      clearTimeout(stop);
      clearInterval(clockTick);
    };
  }, [sleep, player]);
  const sleepText = sleep === "song" ? "no fim" : sleep ? `${Math.max(1, Math.ceil((sleep.at - now) / 60000))} min` : undefined;
  const chooseSleep = () =>
    showPanel({
      icon: icons.sleep,
      title: "Temporizador",
      text: "A música pára sozinha, para adormeceres descansado.",
      choices: [
        ...[5, 10, 15, 30, 45, 60].map((min) => ({ label: `${min} minutos`, onPress: () => setSleep({ at: Date.now() + min * 60000 }) })),
        { label: "No fim desta música", onPress: () => setSleep("song") },
        ...(sleep ? [{ label: "Desligar o temporizador", danger: true, onPress: () => setSleep(null) }] : []),
      ],
    });
  const menu = () =>
    showPanel({
      icon: icons.note,
      title: title || "Música",
      text: byline || "Opções desta música.",
      choices: [
        { label: "Detalhes", onPress: () => showDetails(name ?? file?.name ?? title, uri, file) },
        { label: "Temporizador para adormecer", onPress: chooseSleep },
        ...(own ? [{ label: "Transferir para a nuvem", onPress: () => sendToCloud({ path, name: name ?? file?.name ?? title, mime: file?.mime }, folders) }] : []),
        ...(own ? [{ label: "Partilhar", onPress: () => shareFile(path, file?.mime) }] : []),
        ...(own ? [{ label: "Eliminar", danger: true, onPress: () => deleteFile(path, name ?? file?.name ?? title) }] : []),
      ],
    });

  const fallback = (
    <View style={{ width: "100%", height: "100%", backgroundColor: moodOf(title || uri).top, alignItems: "center", justifyContent: "center" }}>
      <SymbolView name={icons.note} size={96} tintColor="#ffffffcc" />
    </View>
  );

  return (
    <MusicPlayer
      title={title || "Música"}
      byline={byline || undefined}
      seed={`${title}${file?.artist ?? ""}` || uri}
      listLabel="A reproduzir de"
      listTitle={queue.length > 1 ? `Música do telefone · ${queue.length}` : index >= 0 ? "Música do telefone" : "Música da nuvem"}
      cover={file ? <Thumb file={file} kind="audio" size={512} style={{ width: "100%", height: "100%" }} fallback={fallback} /> : fallback}
      at={at}
      total={total}
      playing={playing}
      loading={!status.isLoaded}
      shuffle={shuffle}
      again={again}
      sleepText={sleepText}
      upNext={upNext && queue.length > 1 ? (upNext.title ?? stripExtension(upNext.name)) : undefined}
      onBack={goBack}
      onMenu={menu}
      onToggle={toggle}
      onSeek={seek}
      onPrev={() => (at > 3 || !queue.length ? seek(0) : go(-1))}
      onNext={() => go(1)}
      onShuffle={() => setShuffle(!shuffle)}
      onRepeat={() => setAgain(!again)}
      onSleep={chooseSleep}
    />
  );
}

// ───────────────────────── Video ─────────────────────────

function VideoReader({ uri, name }: { uri: string; name?: string }) {
  const file = useFile(uri, "videos");
  const { folders } = useCloud();
  const title = name ?? file?.name ?? "";
  const path = pathOf(file, uri);
  const canAct = Boolean(path && mediaLibrary && !isCloudPath(path));
  return (
    <VideoPlayer
      uri={uri}
      title={title}
      duration={file?.duration}
      size={file?.width && file.height ? { width: file.width, height: file.height } : undefined}
      onBack={goBack}
      onDetails={() => showDetails(title, uri, file)}
      onShare={canAct ? () => shareFile(path, file?.mime) : undefined}
      onTransfer={canAct ? () => sendToCloud({ path, name: title, mime: file?.mime }, folders) : undefined}
      onDelete={canAct ? () => deleteFile(path, title) : undefined}
    />
  );
}

const readers = { foto: true, musica: true, video: true } as const;

export default function ReaderScreen() {
  const { tipo, uri, name, date } = useLocalSearchParams<{ tipo: string; uri?: string; name?: string; date?: string }>();
  // Without a real file, or of an unknown type, it goes back to the app's opening.
  if (!(tipo in readers) || !uri) return <Redirect href="/" />;
  // The reader appears with the screen: a photo grows in from its centre, music and video fade up.
  const entering = tipo === "foto" ? ZoomIn.duration(380).springify().damping(18) : FadeIn.duration(420);
  return (
    <View style={{ flex: 1, backgroundColor: "#000000" }}>
      <Animated.View entering={entering} style={{ flex: 1 }}>
        {tipo === "foto" ? <PhotoReader uri={uri} name={name} date={date} /> : tipo === "musica" ? <MusicReader uri={uri} name={name} /> : <VideoReader uri={uri} name={name} />}
      </Animated.View>
    </View>
  );
}
