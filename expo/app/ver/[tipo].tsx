import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useEventListener } from "expo";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { useEffect, useMemo, useState } from "react";
import { type LayoutChangeEvent, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Thumb } from "@/components/Thumb";
import { moodOf, MusicPlayer } from "@/components/MusicPlayer";
import { VideoPlayer } from "@/components/VideoPlayer";
import { clock as clockText, fileExtension, type MediaFile, refreshLibrary, shortDate, sizeText, useDevice } from "@/lib/device";
import { type Glyph, glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { showPanel } from "@/lib/panel";
import { deleteEntries, friendly, mediaLibrary, shareWithApps } from "@/lib/storage";
import { space, useAppColorScheme } from "@/lib/theme";

// Photos, music and video open the real file of the phone. Documents open in another app.
// The reader is chosen by the file's type: /ver/foto, /ver/musica, /ver/video.

const icons = {
  back: glyph("chevron.left", "arrow_back"),
  more: glyph("ellipsis", "more_vert"),
  star: glyph("star", "star"),
  heart: glyph("heart", "favorite"),
  play: glyph("play.fill", "play_arrow"),
  pause: glyph("pause.fill", "pause"),
  prev: glyph("backward.end.fill", "skip_previous"),
  next: glyph("forward.end.fill", "skip_next"),
  shuffle: glyph("shuffle", "shuffle"),
  repeat: glyph("repeat", "repeat"),
  share: glyph("square.and.arrow.up", "share"),
  edit: glyph("slider.horizontal.3", "tune"),
  info: glyph("info.circle", "info"),
  trash: glyph("trash", "delete"),
  back10: glyph("gobackward.10", "replay_10"),
  fwd10: glyph("goforward.10", "forward_10"),
  captions: glyph("captions.bubble", "closed_caption"),
  audio: glyph("speaker.wave.2", "volume_up"),
  speed: glyph("speedometer", "speed"),
  rotate: glyph("rotate.right", "screen_rotation"),
  sleep: glyph("moon.zzz", "bedtime"),
  lock: glyph("lock.open", "lock_open"),
  full: glyph("arrow.up.left.and.arrow.down.right", "fullscreen"),
  list: glyph("list.bullet", "format_list_bulleted"),
  search: glyph("magnifyingglass", "search"),
  text: glyph("textformat.size", "format_size"),
  moon: glyph("moon", "dark_mode"),
  spark: glyph("sparkles", "auto_awesome"),
  note: glyph("music.note", "music_note"),
  queue: glyph("list.bullet", "queue_music"),
};

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace("/");
}

/** The colors every reader shares: the app's own blue on its own surfaces. */
function useLook() {
  const c = useSurface();
  const dark = useAppColorScheme() === "dark";
  return { c, dark, blue: dark ? "#74b0ff" : "#1d6fe0", onBlue: dark ? "#0d0d0d" : "#ffffff" };
}

function Round({ icon, label, onPress, color, size = 46, fill }: { icon: Glyph; label: string; onPress: () => void; color: string; size?: number; fill?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        tick();
        onPress();
      }}
      hitSlop={6}
      style={{ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", backgroundColor: fill }}
    >
      <SymbolView name={icon} size={size * 0.52} tintColor={color} />
    </Pressable>
  );
}

function Action({ icon, label, onPress, color }: { icon: Glyph; label: string; onPress: () => void; color: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        tick();
        onPress();
      }}
      style={{ alignItems: "center", gap: 6, minWidth: 64, paddingVertical: space.stack }}
    >
      <SymbolView name={icon} size={24} tintColor={color} />
      <Text style={{ fontSize: 12, color }}>{label}</Text>
    </Pressable>
  );
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** A tappable progress bar. */
function Bar({ value, total, onSeek, color, track }: { value: number; total: number; onSeek: (seconds: number) => void; color: string; track: string }) {
  const [width, setWidth] = useState(0);
  const share = total ? value / total : 0;
  return (
    <Pressable
      accessibilityRole="adjustable"
      accessibilityLabel="Posição"
      accessibilityValue={{ min: 0, max: total, now: Math.round(value) }}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      onPress={(e) => width && onSeek((e.nativeEvent.locationX / width) * total)}
      style={{ height: 28, justifyContent: "center" }}
    >
      <View style={{ height: 4, borderRadius: 2, backgroundColor: track }}>
        <View style={{ width: `${share * 100}%`, height: 4, borderRadius: 2, backgroundColor: color }} />
      </View>
      <View style={{ position: "absolute", left: share * width - 7, width: 14, height: 14, borderRadius: 7, backgroundColor: color }} />
    </Pressable>
  );
}

const soon = (title: string, text: string, icon: Glyph) => showPanel({ icon, title, text });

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
          deleteEntries([path])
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
  const { c } = useLook();
  const insets = useSafeAreaInsets();
  const file = useFile(uri, "photos");
  const title = name ?? file?.name ?? "";
  const path = pathOf(file, uri);
  const editable = Boolean(path && mediaLibrary);
  return (
    <View style={{ flex: 1, backgroundColor: c.card, paddingTop: insets.top }}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: space.stack, minHeight: 60 }}>
        <Round icon={icons.back} label="Voltar" onPress={goBack} color={c.text} />
      </View>

      <View style={{ flex: 1, backgroundColor: c.search, alignItems: "center", justifyContent: "center" }}>
        <Image source={{ uri }} contentFit="contain" accessibilityLabel={title} style={{ width: "100%", height: "100%" }} />
      </View>

      <View style={{ paddingHorizontal: space.margin, paddingTop: space.inset }}>
        <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: "600", color: c.text }}>{title}</Text>
        {file || date ? (
          <Text numberOfLines={1} style={{ fontSize: 13, color: c.muted, marginTop: 2 }}>
            {file
              ? [
                  (file.mime ?? "").split("/")[1]?.toUpperCase() || fileExtension(file.name).toUpperCase(),
                  file.size ? sizeText(file.size) : "",
                  file.width && file.height ? `${file.width} × ${file.height}` : "",
                  shortDate(file.createdAt),
                ]
                  .filter(Boolean)
                  .join(" · ")
              : date}
          </Text>
        ) : null}
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-around", paddingTop: space.stack, paddingBottom: insets.bottom + space.stack }}>
        {editable ? <Action icon={icons.share} label="Partilhar" color={c.text} onPress={() => shareFile(path, file?.mime)} /> : null}
        <Action icon={icons.info} label="Detalhes" color={c.text} onPress={() => showDetails(title, uri, file, date)} />
        {editable ? <Action icon={icons.trash} label="Eliminar" color={c.text} onPress={() => deleteFile(path, title)} /> : null}
      </View>
    </View>
  );
}

// ───────────────────────── Music ─────────────────────────

const stripExtension = (name?: string) => (name ? name.replace(/\.[^.]+$/, "") : undefined);

function MusicReader({ uri, name }: { uri: string; name?: string }) {
  const { c, blue, onBlue } = useLook();
  const insets = useSafeAreaInsets();
  const { music } = useDevice();
  const file = useFile(uri, "audio");
  const player = useAudioPlayer({ uri }, { updateInterval: 500 });
  const status = useAudioPlayerStatus(player);
  const [shuffle, setShuffle] = useState(false);
  const [again, setAgain] = useState(false);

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
  const pick = (step: 1 | -1) => {
    if (!music.length) return undefined;
    if (shuffle && music.length > 1) {
      let at2 = index;
      while (at2 === index) at2 = Math.floor(Math.random() * music.length);
      return music[at2];
    }
    return music[(Math.max(index, 0) + step + music.length) % music.length];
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

  // The sleep timer: the music stops after a time, or at the end of the song.
  const [sleep, setSleep] = useState<{ at: number } | "song" | null>(null);
  const [now, setNow] = useState(Date.now());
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
        ...(path && mediaLibrary ? [{ label: "Partilhar", onPress: () => shareFile(path, file?.mime) }] : []),
        ...(path && mediaLibrary ? [{ label: "Eliminar", danger: true, onPress: () => deleteFile(path, name ?? file?.name ?? title) }] : []),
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
      listTitle={music.length > 1 ? `Música do telefone · ${music.length}` : "Música do telefone"}
      cover={file ? <Thumb file={file} kind="audio" size={512} style={{ width: "100%", height: "100%" }} fallback={fallback} /> : fallback}
      at={at}
      total={total}
      playing={playing}
      shuffle={shuffle}
      again={again}
      sleepText={sleepText}
      upNext={upNext && music.length > 1 ? (upNext.title ?? stripExtension(upNext.name)) : undefined}
      onBack={goBack}
      onMenu={menu}
      onToggle={toggle}
      onSeek={seek}
      onPrev={() => (at > 3 || !music.length ? seek(0) : go(-1))}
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
  const title = name ?? file?.name ?? "";
  const path = pathOf(file, uri);
  const canAct = Boolean(path && mediaLibrary);
  return (
    <VideoPlayer
      uri={uri}
      title={title}
      duration={file?.duration}
      size={file?.width && file.height ? { width: file.width, height: file.height } : undefined}
      onBack={goBack}
      onDetails={() => showDetails(title, uri, file)}
      onShare={canAct ? () => shareFile(path, file?.mime) : undefined}
      onDelete={canAct ? () => deleteFile(path, title) : undefined}
    />
  );
}

const readers = { foto: true, musica: true, video: true } as const;

export default function ReaderScreen() {
  const { tipo, uri, name, date } = useLocalSearchParams<{ tipo: string; uri?: string; name?: string; date?: string }>();
  // Without a real file, or of an unknown type, it goes back to the app's opening.
  if (!(tipo in readers) || !uri) return <Redirect href="/" />;
  if (tipo === "foto") return <PhotoReader uri={uri} name={name} date={date} />;
  if (tipo === "musica") return <MusicReader uri={uri} name={name} />;
  return <VideoReader uri={uri} name={name} />;
}
