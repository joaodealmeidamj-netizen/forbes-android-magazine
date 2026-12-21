import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useEventListener } from "expo";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { useVideoPlayer, VideoView } from "expo-video";
import { useEffect, useState } from "react";
import { type LayoutChangeEvent, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useDevice } from "@/lib/device";
import { type Glyph, glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { showPanel } from "@/lib/panel";
import { space, useAppColorScheme } from "@/lib/theme";

// Photos, music and video open the real file; without one (no `uri`) each reader shows a sample. Documents open in another app.
// The reader is chosen by the file's type: /ver/foto, /ver/musica, /ver/video, /ver/documento.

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

/** Seconds that move while `playing`, and can be set by tapping a bar. */
function usePlayhead(total: number, start: number) {
  const [at, setAt] = useState(start);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setAt((s) => (s + 1 >= total ? total : s + 1)), 1000);
    return () => clearInterval(timer);
  }, [playing, total]);
  useEffect(() => {
    if (at >= total) setPlaying(false);
  }, [at, total]);
  return { at, playing, toggle: () => setPlaying((p) => !p), seek: (to: number) => setAt(Math.max(0, Math.min(total, to))) };
}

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

// ───────────────────────── Photo ─────────────────────────

function PhotoReader({ uri, name, date }: { uri?: string; name?: string; date?: string }) {
  const { c, blue } = useLook();
  const insets = useSafeAreaInsets();
  const [starred, setStarred] = useState(false);
  return (
    <View style={{ flex: 1, backgroundColor: c.card, paddingTop: insets.top }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.stack, minHeight: 60 }}>
        <Round icon={icons.back} label="Voltar" onPress={goBack} color={c.text} />
        <View style={{ flexDirection: "row" }}>
          <Round icon={icons.star} label={starred ? "Tirar dos favoritos" : "Adicionar aos favoritos"} onPress={() => setStarred(!starred)} color={starred ? blue : c.text} />
          <Round icon={icons.more} label="Mais opções" onPress={() => soon("Mais opções", "Definir como fundo, imprimir e mover a foto ficam aqui quando houver fotografias.", icons.more)} color={c.text} />
        </View>
      </View>

      <View style={{ flex: 1, backgroundColor: c.search, alignItems: "center", justifyContent: "center" }}>
        {uri ? (
          <Image source={{ uri }} contentFit="contain" accessibilityLabel={name} style={{ width: "100%", height: "100%" }} />
        ) : (
          <View style={{ width: "86%", aspectRatio: 4 / 3, borderRadius: 8, backgroundColor: "#3d6f9e", overflow: "hidden" }}>
            <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "32%", backgroundColor: "#d9a35b" }} />
            <View style={{ position: "absolute", left: 0, right: 0, bottom: "28%", height: "10%", backgroundColor: "#2f5a85" }} />
            <View style={{ position: "absolute", right: "14%", top: "12%", width: "16%", aspectRatio: 1, borderRadius: 999, backgroundColor: "#f6d77a" }} />
          </View>
        )}
      </View>

      <View style={{ paddingHorizontal: space.margin, paddingTop: space.inset }}>
        <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: "600", color: c.text }}>{name ?? "Foto de exemplo"}</Text>
        <Text style={{ fontSize: 13, color: c.muted, marginTop: 2 }}>{date || "Aqui aparecem o nome e a data da foto."}</Text>
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-around", paddingTop: space.stack, paddingBottom: insets.bottom + space.stack }}>
        <Action icon={icons.share} label="Partilhar" color={c.text} onPress={() => soon("Partilhar", "Envia a foto a outra pessoa ou aplicação.", icons.share)} />
        <Action icon={icons.edit} label="Editar" color={c.text} onPress={() => soon("Editar", "Corta, roda e ajusta a luz da foto.", icons.edit)} />
        <Action icon={icons.info} label="Detalhes" color={c.text} onPress={() => soon("Detalhes", "Mostra o nome, a data, o tamanho e as medidas da foto.", icons.info)} />
        <Action icon={icons.trash} label="Eliminar" color={c.text} onPress={() => soon("Eliminar", "Move a foto para Eliminados, de onde a podes restaurar.", icons.trash)} />
      </View>
    </View>
  );
}

// ───────────────────────── Music ─────────────────────────

const stripExtension = (name?: string) => (name ? name.replace(/\.[^.]+$/, "") : undefined);

function MusicReader({ uri, name }: { uri?: string; name?: string }) {
  const { c, blue, onBlue } = useLook();
  const insets = useSafeAreaInsets();
  const { music } = useDevice();
  const player = useAudioPlayer(uri ? { uri } : null, { updateInterval: 500 });
  const status = useAudioPlayerStatus(player);
  const demo = usePlayhead(227, 84);
  const [liked, setLiked] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [again, setAgain] = useState(false);

  // Plays as soon as it opens, also when the sound continues on silent.
  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
  }, []);
  useEffect(() => {
    if (uri) player.play();
  }, [uri, player]);
  useEffect(() => {
    player.loop = again;
  }, [again, player]);

  const real = Boolean(uri);
  const total = real ? status.duration : 227;
  const at = real ? status.currentTime : demo.at;
  const playing = real ? status.playing : demo.playing;
  const toggle = () => (real ? (status.playing ? player.pause() : player.play()) : demo.toggle());
  const seek = (to: number) => (real ? void player.seekTo(Math.max(0, Math.min(total, to))) : demo.seek(to));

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
    if (real && status.didJustFinish && !again) go(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status.didJustFinish]);
  const upNext = pick(1);

  return (
    <View style={{ flex: 1, backgroundColor: c.page }}>
      <ScrollView contentContainerStyle={{ ...readable, paddingTop: insets.top + space.stack, paddingBottom: insets.bottom + space.group, paddingHorizontal: space.margin }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Round icon={icons.back} label="Voltar" onPress={goBack} color={c.text} fill={c.card} />
          <View style={{ alignItems: "center" }}>
            <Text style={{ fontSize: 11, letterSpacing: 1, color: c.muted }}>A TOCAR DA MINHA MÚSICA</Text>
            <Text style={{ fontSize: 14, fontWeight: "600", color: c.text }}>{music.length ? `${music.length} músicas` : "Favoritas"}</Text>
          </View>
          <Round icon={icons.more} label="Mais opções" onPress={() => soon("Mais opções", "Adicionar a uma lista, ver o álbum e o artista ficam aqui.", icons.more)} color={c.text} fill={c.card} />
        </View>

        <View style={{ width: "100%", maxWidth: 300, aspectRatio: 1, alignSelf: "center", borderRadius: 14, backgroundColor: blue, alignItems: "center", justifyContent: "center", marginTop: space.group }}>
          <SymbolView name={icons.note} size={96} tintColor={onBlue} />
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: space.group }}>
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ fontSize: 22, fontWeight: "700", color: c.text }}>{stripExtension(name) ?? "Noites de Luanda"}</Text>
            <Text numberOfLines={1} style={{ fontSize: 15, color: c.muted, marginTop: 2 }}>Artista desconhecido</Text>
          </View>
          <Round icon={icons.heart} label={liked ? "Tirar dos favoritos" : "Guardar nos favoritos"} onPress={() => setLiked(!liked)} color={liked ? blue : c.text} />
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

        <Pressable
          accessibilityRole="button"
          onPress={() => go(1)}
          style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 56, backgroundColor: c.card, borderRadius: 16, paddingHorizontal: space.inset, marginTop: space.group }}
        >
          <Text style={{ fontSize: 15, fontWeight: "600", color: c.text }}>A seguir</Text>
          <Text numberOfLines={1} style={{ flex: 1, textAlign: "right", fontSize: 14, color: c.muted, marginHorizontal: space.item }}>{stripExtension(upNext?.name) ?? "—"}</Text>
          <SymbolView name={icons.queue} size={22} tintColor={c.muted} />
        </Pressable>
      </ScrollView>
    </View>
  );
}

// ───────────────────────── Video ─────────────────────────

const speeds = [0.5, 1, 1.25, 1.5, 2];

function VideoReader({ uri, name }: { uri?: string; name?: string }) {
  const { blue, onBlue } = useLook();
  const insets = useSafeAreaInsets();
  const player = useVideoPlayer(uri ? { uri } : null, (p) => {
    p.timeUpdateEventInterval = 0.5;
  });
  const demo = usePlayhead(1975, 760);
  const [real, setReal] = useState({ at: 0, total: 0, playing: false });
  const [locked, setLocked] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [fit, setFit] = useState<"contain" | "cover">("contain");

  useEventListener(player, "timeUpdate", (e) => setReal((r) => ({ ...r, at: e.currentTime, total: player.duration || r.total })));
  useEventListener(player, "playingChange", (e) => setReal((r) => ({ ...r, playing: e.isPlaying, total: player.duration || r.total })));
  useEffect(() => {
    if (uri) player.play();
  }, [uri, player]);

  const isReal = Boolean(uri);
  const total = isReal ? real.total : 1975;
  const at = isReal ? real.at : demo.at;
  const playing = isReal ? real.playing : demo.playing;
  const toggle = () => (isReal ? (real.playing ? player.pause() : player.play()) : demo.toggle());
  const seek = (to: number) => {
    const next = Math.max(0, Math.min(total || to, to));
    if (isReal) player.currentTime = next;
    else demo.seek(next);
  };
  const changeSpeed = () => {
    const next = speeds[(speeds.indexOf(speed) + 1) % speeds.length];
    setSpeed(next);
    player.playbackRate = next;
  };
  const white = "#ffffff";
  const dim = "#cfd3da";
  return (
    <View style={{ flex: 1, backgroundColor: "#000000" }}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingTop: insets.top + space.stack, paddingHorizontal: space.stack, minHeight: 64 }}>
        <Round icon={icons.back} label="Voltar" onPress={goBack} color={white} />
        <Text numberOfLines={1} style={{ flex: 1, fontSize: 16, fontWeight: "600", color: white, marginLeft: space.stack }}>{name ?? "Vídeo de exemplo"}</Text>
        <Round icon={icons.more} label="Mais opções" onPress={() => soon("Mais opções", "Detalhes do vídeo, partilhar e eliminar ficam aqui.", icons.more)} color={white} />
      </View>

      <Pressable accessibilityLabel={playing ? "Pausar" : "Reproduzir"} onPress={() => !locked && toggle()} style={{ flex: 1, backgroundColor: "#16261f", alignItems: "center", justifyContent: "center" }}>
        {uri ? <VideoView player={player} nativeControls={false} contentFit={fit} style={{ width: "100%", height: "100%" }} /> : null}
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
        <Action icon={icons.captions} label="Legendas" color={dim} onPress={() => soon("Legendas", "Ainda não há legendas neste vídeo. Em breve poderás juntar um ficheiro de legendas.", icons.captions)} />
        <Action icon={icons.audio} label="Áudio" color={dim} onPress={() => soon("Áudio", "Este vídeo tem uma só faixa de áudio.", icons.audio)} />
        <Action icon={icons.speed} label={`${speed}x`} color={dim} onPress={changeSpeed} />
        <Action icon={icons.rotate} label="Rodar" color={dim} onPress={() => soon("Rodar", "Para ver na horizontal, roda o telefone com a rotação automática ligada.", icons.rotate)} />
        <Action icon={icons.sleep} label="Dormir" color={dim} onPress={() => soon("Temporizador", "Pára o vídeo depois do tempo que escolheres. Ainda não está ligado.", icons.sleep)} />
      </View>
    </View>
  );
}

// ───────────────────────── Document ─────────────────────────

const pageCount = 12;
const textSizes = [0.9, 1, 1.15, 1.3];

function DocumentReader() {
  const { c, dark, blue } = useLook();
  const insets = useSafeAreaInsets();
  const [page, setPage] = useState(3);
  const [night, setNight] = useState(false);
  const [size, setSize] = useState(1);
  // Night reading flips the page: a dark sheet in the light theme and a light one in the dark theme.
  const flip = night ? !dark : dark;
  const sheet = flip ? "#1c1d21" : "#ffffff";
  const ink = flip ? "#e8e8ea" : "#1d1d1f";
  const line = flip ? "#33353b" : "#e4e4e4";
  const widths = ["100%", "96%", "100%", "88%", "100%", "92%", "60%"] as const;
  return (
    <View style={{ flex: 1, backgroundColor: c.page }}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingTop: insets.top + space.stack, paddingHorizontal: space.stack, minHeight: 64 }}>
        <Round icon={icons.back} label="Voltar" onPress={goBack} color={c.text} />
        <View style={{ flex: 1, alignItems: "center" }}>
          <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: "600", color: c.text }}>Documento de exemplo</Text>
          <Text style={{ fontSize: 12, color: c.muted }}>Página {page} de {pageCount}</Text>
        </View>
        <Round icon={icons.more} label="Mais opções" onPress={() => soon("Mais opções", "Partilhar, imprimir e ver os detalhes do documento ficam aqui.", icons.more)} color={c.text} />
      </View>

      <ScrollView contentContainerStyle={{ ...readable, padding: space.margin }}>
        <View style={{ backgroundColor: sheet, borderRadius: 10, padding: space.margin, minHeight: 380, borderWidth: 1, borderColor: line }}>
          <Text style={{ fontSize: 22 * size, fontWeight: "700", color: ink, marginBottom: space.item }}>Título da página {page}</Text>
          {widths.map((w, i) => (
            <View key={i} style={{ width: w, height: 8 * size, borderRadius: 4, backgroundColor: line, marginVertical: 8 * size }} />
          ))}
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            tick();
            soon("Resumo", "Um resumo curto do documento. Fica disponível quando a Omnia ler documentos.", icons.spark);
          }}
          style={{ flexDirection: "row", alignItems: "center", gap: space.stack, backgroundColor: c.card, borderRadius: 16, padding: space.inset, marginTop: space.item }}
        >
          <SymbolView name={icons.spark} size={20} tintColor={blue} />
          <Text style={{ fontSize: 14, fontWeight: "600", color: c.text }}>Resumo do documento</Text>
        </Pressable>
      </ScrollView>

      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.margin }}>
        <Round icon={icons.prev} label="Página anterior" onPress={() => setPage(Math.max(1, page - 1))} color={page === 1 ? c.muted : c.text} />
        <Text style={{ fontSize: 14, color: c.muted }}>{page} / {pageCount}</Text>
        <Round icon={icons.next} label="Página seguinte" onPress={() => setPage(Math.min(pageCount, page + 1))} color={page === pageCount ? c.muted : c.text} />
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-around", paddingBottom: insets.bottom + space.stack, backgroundColor: c.page }}>
        <Action icon={icons.list} label="Índice" color={c.text} onPress={() => soon("Índice", "Salta para qualquer capítulo do documento.", icons.list)} />
        <Action icon={icons.search} label="Procurar" color={c.text} onPress={() => soon("Procurar", "Procura uma palavra dentro do documento.", icons.search)} />
        <Action icon={icons.text} label="Texto" color={c.text} onPress={() => setSize(textSizes[(textSizes.indexOf(size) + 1) % textSizes.length])} />
        <Action icon={icons.moon} label="Modo noite" color={night ? blue : c.text} onPress={() => setNight(!night)} />
      </View>
    </View>
  );
}

const readers = { foto: true, musica: true, video: true, documento: true } as const;

export default function ReaderScreen() {
  const { tipo, uri, name, date } = useLocalSearchParams<{ tipo: string; uri?: string; name?: string; date?: string }>();
  // An unknown type goes back to the app's opening.
  if (!(tipo in readers)) return <Redirect href="/" />;
  if (tipo === "foto") return <PhotoReader uri={uri} name={name} date={date} />;
  if (tipo === "musica") return <MusicReader uri={uri} name={name} />;
  if (tipo === "video") return <VideoReader uri={uri} name={name} />;
  return <DocumentReader />;
}
