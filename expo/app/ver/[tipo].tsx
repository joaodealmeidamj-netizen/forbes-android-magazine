import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useEventListener } from "expo";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { useVideoPlayer, VideoView } from "expo-video";
import { useEffect, useMemo, useState } from "react";
import { type LayoutChangeEvent, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Thumb } from "@/components/Thumb";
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
    if (status.didJustFinish && !again) go(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status.didJustFinish]);
  const upNext = pick(1);

  const title = file?.title ?? stripExtension(name ?? file?.name) ?? "";
  // Only what the file's own tags say: no artist or album line when it has none.
  const byline = [file?.artist, file?.album].filter(Boolean).join(" · ");
  const path = pathOf(file, uri);

  return (
    <View style={{ flex: 1, backgroundColor: c.page }}>
      <ScrollView contentContainerStyle={{ ...readable, paddingTop: insets.top + space.stack, paddingBottom: insets.bottom + space.group, paddingHorizontal: space.margin }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Round icon={icons.back} label="Voltar" onPress={goBack} color={c.text} fill={c.card} />
          <Text style={{ fontSize: 14, fontWeight: "600", color: c.text }}>{music.length ? `${music.length} ${music.length === 1 ? "áudio" : "áudios"}` : ""}</Text>
          <Round icon={icons.info} label="Detalhes" onPress={() => showDetails(name ?? file?.name ?? title, uri, file)} color={c.text} fill={c.card} />
        </View>

        <View style={{ width: "100%", maxWidth: 300, aspectRatio: 1, alignSelf: "center", borderRadius: 14, overflow: "hidden", marginTop: space.group }}>
          {file ? (
            <Thumb
              file={file}
              kind="audio"
              size={512}
              style={{ width: "100%", height: "100%" }}
              fallback={
                <View style={{ width: "100%", height: "100%", backgroundColor: blue, alignItems: "center", justifyContent: "center" }}>
                  <SymbolView name={icons.note} size={96} tintColor={onBlue} />
                </View>
              }
            />
          ) : (
            <View style={{ width: "100%", height: "100%", backgroundColor: blue, alignItems: "center", justifyContent: "center" }}>
              <SymbolView name={icons.note} size={96} tintColor={onBlue} />
            </View>
          )}
        </View>

        <View style={{ marginTop: space.group }}>
          <Text numberOfLines={2} style={{ fontSize: 22, fontWeight: "700", color: c.text }}>{title}</Text>
          {byline ? <Text numberOfLines={1} style={{ fontSize: 15, color: c.muted, marginTop: 2 }}>{byline}</Text> : null}
        </View>

        <View style={{ marginTop: space.inset }}>
          <Bar value={at} total={total} onSeek={seek} color={blue} track={c.search} />
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={{ fontSize: 12, color: c.muted }}>{clock(at)}</Text>
            <Text style={{ fontSize: 12, color: c.muted }}>{clock(total)}</Text>
          </View>
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: space.stack }}>
          <Round icon={icons.shuffle} label="Aleatório" onPress={() => setShuffle(!shuffle)} color={shuffle ? blue : c.muted} />
          <Round icon={icons.prev} label="Anterior" onPress={() => (at > 3 || !music.length ? seek(0) : go(-1))} color={c.text} size={56} />
          <Round icon={playing ? icons.pause : icons.play} label={playing ? "Pausar" : "Reproduzir"} onPress={toggle} color={onBlue} fill={blue} size={72} />
          <Round icon={icons.next} label="Seguinte" onPress={() => go(1)} color={c.text} size={56} />
          <Round icon={icons.repeat} label="Repetir" onPress={() => setAgain(!again)} color={again ? blue : c.muted} />
        </View>

        {upNext && music.length > 1 ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => go(1)}
            style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 56, backgroundColor: c.card, borderRadius: 16, paddingHorizontal: space.inset, marginTop: space.group }}
          >
            <Text style={{ fontSize: 15, fontWeight: "600", color: c.text }}>A seguir</Text>
            <Text numberOfLines={1} style={{ flex: 1, textAlign: "right", fontSize: 14, color: c.muted, marginHorizontal: space.item }}>{upNext.title ?? stripExtension(upNext.name)}</Text>
            <SymbolView name={icons.queue} size={22} tintColor={c.muted} />
          </Pressable>
        ) : null}

        {path && mediaLibrary ? (
          <View style={{ flexDirection: "row", justifyContent: "space-around", marginTop: space.stack }}>
            <Action icon={icons.share} label="Partilhar" color={c.text} onPress={() => shareFile(path, file?.mime)} />
            <Action icon={icons.trash} label="Eliminar" color={c.text} onPress={() => deleteFile(path, name ?? file?.name ?? title)} />
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

// ───────────────────────── Video ─────────────────────────

const speeds = [0.5, 1, 1.25, 1.5, 2];

function VideoReader({ uri, name }: { uri: string; name?: string }) {
  const { blue, onBlue } = useLook();
  const insets = useSafeAreaInsets();
  const file = useFile(uri, "videos");
  const player = useVideoPlayer({ uri }, (p) => {
    p.timeUpdateEventInterval = 0.5;
  });
  const [real, setReal] = useState({ at: 0, total: 0, playing: false });
  const [locked, setLocked] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [fit, setFit] = useState<"contain" | "cover">("contain");

  useEventListener(player, "timeUpdate", (e) => setReal((r) => ({ ...r, at: e.currentTime, total: player.duration || r.total })));
  useEventListener(player, "playingChange", (e) => setReal((r) => ({ ...r, playing: e.isPlaying, total: player.duration || r.total })));
  useEffect(() => {
    player.play();
  }, [uri, player]);

  const total = real.total || file?.duration || 0;
  const at = real.at;
  const playing = real.playing;
  const toggle = () => (real.playing ? player.pause() : player.play());
  const seek = (to: number) => {
    player.currentTime = Math.max(0, Math.min(total || to, to));
  };
  const changeSpeed = () => {
    const next = speeds[(speeds.indexOf(speed) + 1) % speeds.length];
    setSpeed(next);
    player.playbackRate = next;
  };
  const title = name ?? file?.name ?? "";
  const path = pathOf(file, uri);
  const white = "#ffffff";
  const dim = "#cfd3da";
  return (
    <View style={{ flex: 1, backgroundColor: "#000000" }}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingTop: insets.top + space.stack, paddingHorizontal: space.stack, minHeight: 64 }}>
        <Round icon={icons.back} label="Voltar" onPress={goBack} color={white} />
        <Text numberOfLines={1} style={{ flex: 1, fontSize: 16, fontWeight: "600", color: white, marginLeft: space.stack }}>{title}</Text>
      </View>

      <Pressable accessibilityLabel={playing ? "Pausar" : "Reproduzir"} onPress={() => !locked && toggle()} style={{ flex: 1, backgroundColor: "#000000", alignItems: "center", justifyContent: "center" }}>
        <VideoView player={player} nativeControls={false} contentFit={fit} style={{ width: "100%", height: "100%" }} />
        {!playing ? (
          <View style={{ position: "absolute" }}>
            <Round icon={icons.play} label="Reproduzir" onPress={() => !locked && toggle()} color={onBlue} fill={blue} size={76} />
          </View>
        ) : null}
      </Pressable>

      <View style={{ paddingHorizontal: space.margin, paddingTop: space.stack }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.item }}>
          <Text style={{ fontSize: 12, color: white, width: 44 }}>{clock(at)}</Text>
          <View style={{ flex: 1 }}>
            <Bar value={at} total={total} onSeek={(to) => !locked && seek(to)} color={blue} track="#ffffff40" />
          </View>
          <Text style={{ fontSize: 12, color: white, width: 44, textAlign: "right" }}>{clock(total)}</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Round icon={icons.lock} label={locked ? "Desbloquear" : "Bloquear controlos"} onPress={() => setLocked(!locked)} color={locked ? blue : white} />
          <Round icon={icons.back10} label="Recuar 10 segundos" onPress={() => !locked && seek(at - 10)} color={white} size={52} />
          <Round icon={playing ? icons.pause : icons.play} label={playing ? "Pausar" : "Reproduzir"} onPress={() => !locked && toggle()} color={onBlue} fill={blue} size={64} />
          <Round icon={icons.fwd10} label="Avançar 10 segundos" onPress={() => !locked && seek(at + 10)} color={white} size={52} />
          <Round icon={icons.full} label="Ajustar ao ecrã" onPress={() => setFit(fit === "contain" ? "cover" : "contain")} color={fit === "cover" ? blue : white} />
        </View>
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-around", paddingTop: space.stack, paddingBottom: insets.bottom + space.stack }}>
        <Action icon={icons.speed} label={`${speed}x`} color={dim} onPress={changeSpeed} />
        <Action icon={icons.info} label="Detalhes" color={dim} onPress={() => showDetails(title, uri, file)} />
        {path && mediaLibrary ? <Action icon={icons.share} label="Partilhar" color={dim} onPress={() => shareFile(path, file?.mime)} /> : null}
        {path && mediaLibrary ? <Action icon={icons.trash} label="Eliminar" color={dim} onPress={() => deleteFile(path, title)} /> : null}
      </View>
    </View>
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
