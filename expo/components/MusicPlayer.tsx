import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { SymbolView } from "expo-symbols";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Animated, Easing, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Slider } from "@/components/Slider";
import { type Glyph, glyph } from "@/lib/folders";
import { tick } from "@/lib/haptics";

const GREEN = "#1ed760";
const WHITE = "#ffffff";
const FADED = "#ffffffb3";

const icons = {
  down: glyph("chevron.down", "keyboard_arrow_down"),
  more: glyph("ellipsis", "more_vert"),
  play: glyph("play.fill", "play_arrow"),
  pause: glyph("pause.fill", "pause"),
  prev: glyph("backward.end.fill", "skip_previous"),
  next: glyph("forward.end.fill", "skip_next"),
  shuffle: glyph("shuffle", "shuffle"),
  repeat: glyph("repeat", "repeat"),
  timer: glyph("timer", "timer"),
  queue: glyph("list.bullet", "queue_music"),
  note: glyph("music.note", "music_note"),
};

const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n));

const clock = (s: number) => {
  const t = Math.max(0, Math.floor(Number.isFinite(s) ? s : 0));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};

function hsl(h: number, s: number, l: number) {
  const sat = s / 100;
  const light = l / 100;
  const a = sat * Math.min(light, 1 - light);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = light - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(255 * c).toString(16).padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

/** Each song gets its own color, the same every time, so the page always has the mood of what plays. */
export function moodOf(seed: string) {
  let hash = 7;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) % 360;
  return { top: hsl(hash, 38, 36), middle: hsl(hash, 32, 19), hue: hash };
}

/** One line of text that glides sideways when it is longer than the room it has. */
function Marquee({ text, size, weight, color }: { text: string; size: number; weight: "700" | "400"; color: string }) {
  const [box, setBox] = useState(0);
  const [wide, setWide] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  const overflow = wide - box;
  useEffect(() => {
    x.setValue(0);
    if (box === 0 || overflow <= 4) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(1800),
        Animated.timing(x, { toValue: -overflow - 8, duration: (overflow + 8) * 30, easing: Easing.linear, useNativeDriver: true }),
        Animated.delay(1200),
        Animated.timing(x, { toValue: 0, duration: 500, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [overflow, box, text, x]);
  return (
    <View onLayout={(e) => setBox(e.nativeEvent.layout.width)} style={{ overflow: "hidden" }}>
      <Animated.View style={{ flexDirection: "row", alignSelf: "flex-start", transform: [{ translateX: x }] }}>
        <Text numberOfLines={1} onLayout={(e) => setWide(e.nativeEvent.layout.width)} style={{ flexShrink: 0, fontSize: size, fontWeight: weight, color }}>
          {text}
        </Text>
      </Animated.View>
    </View>
  );
}

function Button({ icon, label, onPress, color = WHITE, size = 48, fill, dot = false }: { icon: Glyph; label: string; onPress: () => void; color?: string; size?: number; fill?: string; dot?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        tick();
        onPress();
      }}
      hitSlop={6}
      style={({ pressed }) => ({ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", backgroundColor: fill, opacity: pressed ? 0.6 : 1 })}
    >
      <SymbolView name={icon} size={size * 0.5} tintColor={color} />
      {dot ? <View style={{ position: "absolute", bottom: 2, width: 4, height: 4, borderRadius: 2, backgroundColor: color }} /> : null}
    </Pressable>
  );
}

export type MusicPlayerProps = {
  title: string;
  byline?: string;
  /** What the cover shows; the player sets its size, rounding and shadow. */
  cover: ReactNode;
  /** Gives the page its color. */
  seed: string;
  listLabel: string;
  listTitle: string;
  at: number;
  total: number;
  playing: boolean;
  /** The song is still being opened. */
  loading?: boolean;
  shuffle: boolean;
  again: boolean;
  /** Time left on the sleep timer, when one is running. */
  sleepText?: string;
  upNext?: string;
  onBack: () => void;
  onMenu: () => void;
  onToggle: () => void;
  onSeek: (seconds: number) => void;
  onPrev: () => void;
  onNext: () => void;
  onShuffle: () => void;
  onRepeat: () => void;
  onSleep: () => void;
};

/** The music page: a color from the song, a large cover, and big, easy controls. */
export function MusicPlayer(p: MusicPlayerProps) {
  const insets = useSafeAreaInsets();
  const win = useWindowDimensions();
  const mood = useMemo(() => moodOf(p.seed), [p.seed]);
  const [scrub, setScrub] = useState<number | null>(null);

  // The cover rests a little smaller while the music is paused, and comes forward when it plays.
  const scale = useRef(new Animated.Value(p.playing ? 1 : 0.9)).current;
  useEffect(() => {
    Animated.spring(scale, { toValue: p.playing ? 1 : 0.9, friction: 7, tension: 60, useNativeDriver: true }).start();
  }, [p.playing, scale]);

  const shown = scrub !== null ? scrub * p.total : p.at;
  const share = p.total ? clamp(shown / p.total) : 0;
  const cover = Math.max(180, Math.min(win.width - 56, 380, win.height * 0.4));

  return (
    <View style={{ flex: 1, backgroundColor: "#121212" }}>
      <StatusBar style="light" />
      <LinearGradient colors={[mood.top, mood.middle, "#121212"]} locations={[0, 0.5, 0.95]} style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1, alignSelf: "center", width: "100%", maxWidth: 520, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24, paddingHorizontal: 24 }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Button icon={icons.down} label="Fechar" onPress={p.onBack} size={44} />
          <View style={{ flex: 1, alignItems: "center", paddingHorizontal: 8 }}>
            <Text numberOfLines={1} style={{ fontSize: 12, color: FADED }}>{p.listLabel}</Text>
            <Text numberOfLines={1} accessibilityRole="header" style={{ fontSize: 14, fontWeight: "700", color: WHITE }}>{p.listTitle}</Text>
          </View>
          <Button icon={icons.more} label="Mais opções" onPress={p.onMenu} size={44} />
        </View>

        <View style={{ flex: 1, minHeight: 24 }} />

        <Animated.View
          style={{
            width: cover,
            height: cover,
            alignSelf: "center",
            transform: [{ scale }],
            borderRadius: 14,
            backgroundColor: mood.middle,
            elevation: 18,
            shadowColor: "#000000",
            shadowOpacity: 0.45,
            shadowRadius: 24,
            shadowOffset: { width: 0, height: 12 },
          }}
        >
          <View style={{ flex: 1, borderRadius: 14, overflow: "hidden" }}>{p.cover}</View>
        </Animated.View>

        <View style={{ flex: 1, minHeight: 24 }} />

        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Marquee text={p.title} size={24} weight="700" color={WHITE} />
            {p.byline ? <Marquee text={p.byline} size={16} weight="400" color={FADED} /> : null}
          </View>
          <Button icon={icons.repeat} label={p.again ? "Repetir: ligado" : "Repetir: desligado"} onPress={p.onRepeat} color={p.again ? GREEN : FADED} dot={p.again} />
        </View>

        <View style={{ marginTop: 12 }}>
          <Slider
            label="Posição da música"
            valueText={`${clock(shown)} de ${clock(p.total)}`}
            value={share}
            color={WHITE}
            track="#ffffff40"
            onChange={setScrub}
            onEnd={(v) => {
              if (p.total) p.onSeek(v * p.total);
              setScrub(null);
            }}
          />
          <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: -4 }}>
            <Text style={{ fontSize: 13, color: FADED }}>{clock(shown)}</Text>
            <Text style={{ fontSize: 13, color: FADED }}>{clock(p.total)}</Text>
          </View>
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 16 }}>
          <Button icon={icons.shuffle} label={p.shuffle ? "Aleatório: ligado" : "Aleatório: desligado"} onPress={p.onShuffle} color={p.shuffle ? GREEN : WHITE} size={52} dot={p.shuffle} />
          <Button icon={icons.prev} label="Anterior" onPress={p.onPrev} size={60} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={p.loading ? "A carregar" : p.playing ? "Pausar" : "Reproduzir"}
            onPress={() => {
              tick();
              p.onToggle();
            }}
            style={({ pressed }) => ({ width: 80, height: 80, borderRadius: 40, backgroundColor: WHITE, alignItems: "center", justifyContent: "center", transform: [{ scale: pressed ? 0.94 : 1 }] })}
          >
            {p.loading ? <ActivityIndicator size="large" color="#121212" /> : <SymbolView name={p.playing ? icons.pause : icons.play} size={38} tintColor="#121212" />}
          </Pressable>
          <Button icon={icons.next} label="Seguinte" onPress={p.onNext} size={60} />
          <View style={{ alignItems: "center" }}>
            <Button icon={icons.timer} label={p.sleepText ? `Temporizador: ${p.sleepText}` : "Temporizador para adormecer"} onPress={p.onSleep} color={p.sleepText ? GREEN : WHITE} size={52} dot={Boolean(p.sleepText)} />
          </View>
        </View>
        {p.sleepText ? <Text style={{ alignSelf: "flex-end", marginTop: 2, marginRight: 6, fontSize: 12, color: GREEN }}>{p.sleepText}</Text> : <View style={{ height: 16 }} />}

        {p.upNext ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`A seguir: ${p.upNext}`}
            onPress={() => {
              tick();
              p.onNext();
            }}
            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, marginTop: 8, paddingHorizontal: 16, borderRadius: 16, backgroundColor: "#ffffff1f", opacity: pressed ? 0.7 : 1 })}
          >
            <SymbolView name={icons.queue} size={22} tintColor={FADED} />
            <Text style={{ fontSize: 14, fontWeight: "700", color: WHITE }}>A seguir</Text>
            <Text numberOfLines={1} style={{ flex: 1, textAlign: "right", fontSize: 14, color: FADED }}>{p.upNext}</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </View>
  );
}

export const musicIcons = icons;
