import { useEventListener } from "expo";
import { StatusBar } from "expo-status-bar";
import { SymbolView } from "expo-symbols";
import { type VideoContentFit, useVideoPlayer, VideoView } from "expo-video";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, AppState, BackHandler, PanResponder, PixelRatio, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Slider } from "@/components/Slider";
import { type Glyph, glyph } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { brightnessAvailable, immersive, keepAwake, type Layout, lockLayout, readBrightness, resetBrightness, restorePortrait, writeBrightness } from "@/lib/videoDevice";

const BLUE = "#3b3fe0";
const WHITE = "#ffffff";
const SOFT = "#ffffff26";
const HIDE_AFTER = 3500;
const SKIP = 10;

const icons = {
  back: glyph("chevron.left", "arrow_back"),
  more: glyph("ellipsis", "more_vert"),
  cloud: glyph("icloud.and.arrow.up", "cloud_upload"),
  play: glyph("play.fill", "play_arrow"),
  pause: glyph("pause.fill", "pause"),
  replay: glyph("arrow.counterclockwise", "replay"),
  back10: glyph("gobackward.10", "replay_10"),
  fwd10: glyph("goforward.10", "forward_10"),
  share: glyph("square.and.arrow.up", "share"),
  speed: glyph("speedometer", "speed"),
  rotate: glyph("rotate.right", "screen_rotation"),
  lock: glyph("lock.fill", "lock"),
  unlock: glyph("lock.open", "lock_open"),
  mute: glyph("speaker.slash.fill", "volume_off"),
  volume: glyph("speaker.wave.3.fill", "volume_up"),
  sun: glyph("sun.max.fill", "light_mode"),
  fit: glyph("arrow.up.left.and.arrow.down.right", "fit_screen"),
  stretch: glyph("arrow.left.and.right", "swap_horiz"),
  crop: glyph("crop", "crop"),
  info: glyph("info.circle", "info"),
  trash: glyph("trash", "delete"),
  close: glyph("xmark", "close"),
};

type Fit = "contain" | "fill" | "cover" | "actual";
type Hud = { icon: Glyph | null; title: string; text?: string; fraction?: number };

const scales: { fit: Fit; label: string; icon: Glyph | null }[] = [
  { fit: "contain", label: "Ajustar ao ecrã", icon: icons.fit },
  { fit: "fill", label: "Esticar", icon: icons.stretch },
  { fit: "cover", label: "Cortar para encher", icon: icons.crop },
  { fit: "actual", label: "Tamanho original, 1:1", icon: null },
];
const speeds = [0.5, 0.75, 1, 1.25, 1.5, 2];

const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n));

/** 1:33:52 for a long video, 4:05 for a short one. */
function clock(seconds: number) {
  const s = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

function Round({ icon, label, onPress, size = 48, fill, color = WHITE, children }: { icon: Glyph | null; label: string; onPress: () => void; size?: number; fill?: string; color?: string; children?: React.ReactNode }) {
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
      {icon ? <SymbolView name={icon} size={size * 0.5} tintColor={color} /> : null}
      {children}
    </Pressable>
  );
}

export type VideoPlayerProps = {
  uri: string;
  title: string;
  /** What the phone already knows about the video, shown before the player has read the file. */
  duration?: number;
  size?: { width: number; height: number };
  onBack: () => void;
  onDetails: () => void;
  onShare?: () => void;
  onTransfer?: () => void;
  onDelete?: () => void;
};

/**
 * The video player: it turns the screen by itself, shows its controls for a moment and hides them.
 * Swipe sideways to move through the video; swipe up or down on the left half for brightness and on the right half for
 * volume; tap to show the controls; tap twice on either side to skip 10 seconds.
 */
export function VideoPlayer({ uri, title, duration, size, onBack, onDetails, onShare, onTransfer, onDelete }: VideoPlayerProps) {
  const insets = useSafeAreaInsets();
  const win = useWindowDimensions();
  const player = useVideoPlayer({ uri }, (p) => {
    p.timeUpdateEventInterval = 0.25;
    p.loop = false;
  });

  // What the player reports.
  const [at, setAt] = useState(0);
  const [total, setTotal] = useState(duration ?? 0);
  const [playing, setPlaying] = useState(false);
  const [status, setStatus] = useState<"idle" | "loading" | "readyToPlay" | "error">("loading");
  const [failure, setFailure] = useState<string | null>(null);
  const [ended, setEnded] = useState(false);
  const [track, setTrack] = useState<{ width: number; height: number } | null>(size ?? null);

  // What the person chose.
  const [layout, setLayout] = useState<Layout>(size && size.height > size.width ? "portrait" : "landscape");
  const [fit, setFit] = useState<Fit>("contain");
  const [speed, setSpeed] = useState(1);
  const [volume, setVolume] = useState(1);
  const [bright, setBright] = useState(0.5);
  const [locked, setLocked] = useState(false);
  const [ui, setUi] = useState(true);
  const [panel, setPanel] = useState(false);
  const [scrub, setScrub] = useState<number | null>(null);
  const [hud, setHud] = useState<Hud | null>(null);
  const [surface, setSurface] = useState({ width: win.width, height: win.height });
  const [pulse, setPulse] = useState(0);
  const turnedByHand = useRef(false);
  const written = useRef(-1);

  useEventListener(player, "timeUpdate", (e) => setAt(e.currentTime));
  useEventListener(player, "playingChange", (e) => {
    setPlaying(e.isPlaying);
    if (e.isPlaying) setEnded(false);
  });
  useEventListener(player, "statusChange", (e) => {
    setStatus(e.status);
    setFailure(e.status === "error" ? (e.error?.message ?? "Erro desconhecido") : null);
  });
  useEventListener(player, "sourceLoad", (e) => {
    if (e.duration > 0) setTotal(e.duration);
  });
  useEventListener(player, "videoTrackChange", (e) => {
    const s = e.videoTrack?.size;
    if (s && s.width > 0 && s.height > 0) setTrack({ width: s.width, height: s.height });
  });
  useEventListener(player, "playToEnd", () => {
    setEnded(true);
    setUi(true);
  });

  // Starts playing, and gives the phone back as it was when the player closes.
  useEffect(() => {
    player.play();
    setStatus(player.status);
    if (player.duration > 0) setTotal(player.duration);
    setVolume(player.volume);
    let current = true;
    readBrightness().then((v) => current && setBright(v));
    return () => {
      current = false;
      void restorePortrait();
      void resetBrightness();
      keepAwake(false);
    };
  }, [player]);

  // The screen turns to the video, and stays turned until the rotate button is used.
  useEffect(() => {
    void lockLayout(layout);
  }, [layout]);

  // Full screen: the phone's own buttons stay hidden, also after turning the phone or coming back to the app.
  useEffect(() => {
    immersive(true);
    const again = setTimeout(() => immersive(true), 400);
    const watch = AppState.addEventListener("change", (state) => state === "active" && immersive(true));
    return () => {
      clearTimeout(again);
      watch.remove();
      immersive(false);
    };
  }, [layout]);

  // The phone's back button closes the settings first.
  useEffect(() => {
    if (!panel) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      setPanel(false);
      return true;
    });
    return () => back.remove();
  }, [panel]);
  useEffect(() => {
    if (turnedByHand.current || !track) return;
    setLayout(track.height > track.width ? "portrait" : "landscape");
  }, [track]);

  useEffect(() => {
    keepAwake(playing);
  }, [playing]);

  // The controls leave by themselves while the video plays.
  useEffect(() => {
    if (!ui || !playing || panel || scrub !== null || status === "error" || ended) return;
    const timer = setTimeout(() => setUi(false), HIDE_AFTER);
    return () => clearTimeout(timer);
  }, [ui, playing, panel, scrub, status, ended, pulse]);

  const hudTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showHud = (next: Hud, keep = 900) => {
    setHud(next);
    if (hudTimer.current) clearTimeout(hudTimer.current);
    hudTimer.current = setTimeout(() => setHud(null), keep);
  };
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (hudTimer.current) clearTimeout(hudTimer.current);
      if (tapTimer.current) clearTimeout(tapTimer.current);
    },
    [],
  );

  const length = total || player.duration || 0;
  const seekTo = (to: number) => {
    const next = clamp(to, 0, length || to);
    player.currentTime = next;
    setAt(next);
    setEnded(false);
  };
  const toggle = () => {
    if (ended || (length > 0 && at >= length - 0.3)) {
      seekTo(0);
      player.play();
    } else if (playing) player.pause();
    else player.play();
  };
  const skip = (by: number) => {
    seekTo(at + by);
    showHud({ icon: by > 0 ? icons.fwd10 : icons.back10, title: `${by > 0 ? "+" : "−"}${Math.abs(by)} s`, text: clock(clamp(at + by, 0, length)) });
  };
  const changeVolume = (v: number) => {
    const next = clamp(v);
    player.muted = false;
    player.volume = next;
    setVolume(next);
  };
  const changeBrightness = (v: number) => {
    const next = clamp(v, 0.02, 1);
    setBright(next);
    if (Math.abs(next - written.current) >= 0.015 || next <= 0.02 || next >= 1) {
      written.current = next;
      void writeBrightness(next);
    }
  };
  const changeSpeed = (v: number) => {
    player.playbackRate = v;
    setSpeed(v);
  };
  const rotate = () => {
    turnedByHand.current = true;
    setLayout((l) => (l === "landscape" ? "portrait" : "landscape"));
  };

  // The gestures on the picture. The responder is made once, so it reads everything through `live`.
  const live = useRef({ at, length, volume, bright, locked, surface, skip, seekTo, changeVolume, changeBrightness, showHud, toggle, setUi, ui });
  live.current = { at, length, volume, bright, locked, surface, skip, seekTo, changeVolume, changeBrightness, showHud, toggle, setUi, ui };

  const gesture = useMemo(() => {
    let mode: "none" | "seek" | "brightness" | "volume" = "none";
    let from = { x: 0, at: 0, volume: 1, bright: 0.5 };
    let startDy = 0;
    let target = 0;
    let lastTap = 0;
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const l = live.current;
        mode = "none";
        from = { x: e.nativeEvent.pageX, at: l.at, volume: l.volume, bright: l.bright };
        target = l.at;
      },
      onPanResponderMove: (_, g) => {
        const l = live.current;
        if (l.locked) return;
        if (mode === "none") {
          if (Math.abs(g.dx) < 14 && Math.abs(g.dy) < 14) return;
          mode = Math.abs(g.dx) > Math.abs(g.dy) ? "seek" : from.x < win.width / 2 ? "brightness" : "volume";
          startDy = g.dy;
          l.setUi(false);
        }
        if (mode === "seek") {
          if (!l.length) return;
          // A swipe across the whole picture is at most four minutes.
          const span = Math.max(30, Math.min(l.length, 240));
          target = clamp(from.at + (g.dx / l.surface.width) * span, 0, l.length);
          const diff = Math.round(target - from.at);
          l.showHud({ icon: null, title: `${diff >= 0 ? "+" : "−"}${Math.abs(diff)} s`, text: `${clock(target)} / ${clock(l.length)}`, fraction: target / l.length }, 1500);
          return;
        }
        const next = clamp((mode === "volume" ? from.volume : from.bright) - (g.dy - startDy) / (l.surface.height * 0.6), mode === "brightness" ? 0.02 : 0);
        if (mode === "volume") {
          l.changeVolume(next);
          l.showHud({ icon: next === 0 ? icons.mute : icons.volume, title: `${Math.round(next * 100)}%`, text: "Volume", fraction: next }, 1200);
        } else {
          l.changeBrightness(next);
          l.showHud({ icon: icons.sun, title: `${Math.round(next * 100)}%`, text: "Brilho", fraction: next }, 1200);
        }
      },
      onPanResponderRelease: (e, g) => {
        const l = live.current;
        if (mode === "seek") {
          l.seekTo(target);
          mode = "none";
          return;
        }
        if (mode !== "none") {
          mode = "none";
          return;
        }
        if (Math.abs(g.dx) > 10 || Math.abs(g.dy) > 10) return;
        // A tap shows or hides the controls; two taps skip, or pause in the middle.
        const now = Date.now();
        if (tapTimer.current) clearTimeout(tapTimer.current);
        if (!l.locked && now - lastTap < 300) {
          lastTap = 0;
          const third = win.width / 3;
          if (from.x < third) l.skip(-SKIP);
          else if (from.x > third * 2) l.skip(SKIP);
          else l.toggle();
          return;
        }
        lastTap = now;
        tapTimer.current = setTimeout(() => l.setUi(!live.current.ui), 280);
      },
      onPanResponderTerminate: () => {
        mode = "none";
      },
    });
  }, [win.width]);

  const failed = status === "error";
  const loading = status === "loading" && !failed;
  const shown = scrub !== null ? scrub * length : at;
  const share = length ? clamp(shown / length) : 0;
  const side = Math.max(insets.left, insets.right, 0) + 20;
  const compact = layout === "landscape";

  // "1:1" shows the video at its own size in pixels.
  const actual = fit === "actual" && track ? { width: track.width / PixelRatio.get(), height: track.height / PixelRatio.get() } : null;
  const contentFit: VideoContentFit = fit === "actual" ? "contain" : fit;

  const panelWidth = compact ? Math.min(400, win.width * 0.5) : win.width * 0.9;

  return (
    <View style={{ flex: 1, backgroundColor: "#000000" }}>
      <StatusBar hidden />

      <View
        accessibilityLabel={playing ? "Vídeo a reproduzir. Toca para ver os controlos." : "Vídeo em pausa. Toca para ver os controlos."}
        onLayout={(e) => setSurface({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
        {...gesture.panHandlers}
        style={{ flex: 1, alignItems: "center", justifyContent: "center", overflow: "hidden" }}
      >
        <VideoView
          player={player}
          nativeControls={false}
          contentFit={contentFit}
          allowsPictureInPicture={false}
          pointerEvents="none"
          style={actual ?? { width: "100%", height: "100%" }}
        />
        {/* Without a way to change the phone's brightness, the picture is dimmed instead. */}
        {!brightnessAvailable && bright < 1 ? <View pointerEvents="none" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "#000000", opacity: (1 - bright) * 0.85 }} /> : null}

        {loading ? (
          <View pointerEvents="none" style={{ position: "absolute", alignItems: "center", gap: 12 }}>
            <ActivityIndicator size="large" color={WHITE} />
            <Text style={{ fontSize: 14, color: WHITE }}>A carregar vídeo…</Text>
          </View>
        ) : null}

        {failed ? (
          <View style={{ position: "absolute", alignItems: "center", gap: 12, paddingHorizontal: 32 }}>
            <Text style={{ fontSize: 18, fontWeight: "700", color: WHITE, textAlign: "center" }}>Não foi possível reproduzir este vídeo</Text>
            <Text style={{ fontSize: 14, color: "#cfd3da", textAlign: "center" }}>{failure}</Text>
            <Pressable accessibilityRole="button" onPress={onBack} style={{ backgroundColor: BLUE, borderRadius: 24, minHeight: 48, paddingHorizontal: 28, justifyContent: "center" }}>
              <Text style={{ fontSize: 16, fontWeight: "600", color: WHITE }}>Voltar</Text>
            </Pressable>
          </View>
        ) : null}

        {ended && !failed && !locked ? (
          <View style={{ position: "absolute" }}>
            <Round icon={icons.replay} label="Ver outra vez" onPress={toggle} size={76} fill={BLUE} />
          </View>
        ) : null}

        {hud ? (
          <View pointerEvents="none" style={{ position: "absolute", top: "28%", minWidth: 140, alignItems: "center", gap: 6, paddingVertical: 14, paddingHorizontal: 22, borderRadius: 20, backgroundColor: "#000000b3" }}>
            {hud.icon ? <SymbolView name={hud.icon} size={30} tintColor={WHITE} /> : null}
            <Text style={{ fontSize: 22, fontWeight: "700", color: WHITE }}>{hud.title}</Text>
            {hud.text ? <Text style={{ fontSize: 13, color: "#cfd3da" }}>{hud.text}</Text> : null}
            {hud.fraction !== undefined ? (
              <View style={{ width: 120, height: 4, borderRadius: 2, backgroundColor: SOFT }}>
                <View style={{ width: `${clamp(hud.fraction) * 100}%`, height: 4, borderRadius: 2, backgroundColor: WHITE }} />
              </View>
            ) : null}
          </View>
        ) : null}
      </View>

      {ui && !locked ? (
        <View pointerEvents="box-none" onTouchStart={() => setPulse((n) => n + 1)} style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, justifyContent: "space-between" }}>
          <View pointerEvents="box-none" style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingTop: Math.max(insets.top, 8) + 4, paddingBottom: 24, paddingLeft: side, paddingRight: side, backgroundColor: "#00000066" }}>
            <Round icon={icons.back} label="Voltar" onPress={onBack} />
            <Text numberOfLines={1} style={{ flex: 1, fontSize: 17, fontWeight: "600", color: WHITE }}>
              {title}
            </Text>
            <Round icon={icons.more} label="Mais opções" onPress={() => setPanel(true)} />
          </View>

          <View pointerEvents="box-none" style={{ paddingBottom: Math.max(insets.bottom, 8) + 4, paddingTop: 24, paddingLeft: side, paddingRight: side, backgroundColor: "#00000066" }}>
            <View pointerEvents="box-none" style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <Text style={{ width: 52, fontSize: 13, color: WHITE }}>{clock(shown)}</Text>
              <View style={{ flex: 1 }}>
                <Slider
                  label="Posição do vídeo"
                  valueText={`${clock(shown)} de ${clock(length)}`}
                  value={share}
                  color={WHITE}
                  track="#ffffff55"
                  onStart={() => setUi(true)}
                  onChange={setScrub}
                  onEnd={(v) => {
                    if (length) seekTo(v * length);
                    setScrub(null);
                  }}
                />
              </View>
              <Text style={{ width: 52, fontSize: 13, color: WHITE, textAlign: "right" }}>{clock(length)}</Text>
            </View>
            <View pointerEvents="box-none" style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <View pointerEvents="box-none" style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Round icon={ended ? icons.replay : playing ? icons.pause : icons.play} label={ended ? "Ver outra vez" : playing ? "Pausar" : "Reproduzir"} onPress={toggle} size={56} />
                <Round icon={icons.back10} label="Recuar 10 segundos" onPress={() => skip(-SKIP)} />
                <Round icon={icons.fwd10} label="Avançar 10 segundos" onPress={() => skip(SKIP)} />
              </View>
              <View pointerEvents="box-none" style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                {onShare ? <Round icon={icons.share} label="Partilhar" onPress={onShare} /> : null}
                <Round icon={icons.speed} label={`Velocidade, ${speed}x`} onPress={() => setPanel(true)} />
                <Round icon={icons.rotate} label={compact ? "Pôr na vertical" : "Pôr na horizontal"} onPress={rotate} />
              </View>
            </View>
          </View>
        </View>
      ) : null}

      {/* The lock is the only control left while the controls are locked. */}
      {(ui || locked) && !failed ? (
        <View pointerEvents="box-none" style={{ position: "absolute", top: 0, bottom: 0, right: side, justifyContent: "center" }}>
          <Round
            icon={locked ? icons.lock : icons.unlock}
            label={locked ? "Desbloquear controlos" : "Bloquear controlos"}
            onPress={() => {
              setLocked(!locked);
              setUi(true);
              setPanel(false);
            }}
            fill={locked ? BLUE : "#00000066"}
          />
        </View>
      ) : null}

      {panel ? (
        <Pressable accessibilityLabel="Fechar" onPress={() => setPanel(false)} style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, zIndex: 10, backgroundColor: "#00000055", alignItems: "flex-end" }}>
          {/* The panel's own touches must not close it. */}
          <Pressable onPress={() => {}} style={{ width: panelWidth, height: "100%", backgroundColor: "#1b1b1fee", borderTopLeftRadius: 28, borderBottomLeftRadius: 28 }}>
            <ScrollView contentContainerStyle={{ padding: 20, paddingTop: Math.max(insets.top, 12) + 8, paddingBottom: Math.max(insets.bottom, 12) + 16, paddingRight: Math.max(insets.right, 0) + 20, gap: 14 }}>
              <View pointerEvents="box-none" style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <Text accessibilityRole="header" style={{ fontSize: 17, color: WHITE }}>Escala</Text>
                <Round icon={icons.close} label="Fechar" onPress={() => setPanel(false)} size={40} />
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                {scales.map((s) => (
                  <Round key={s.fit} icon={s.icon} label={s.label} size={60} fill={fit === s.fit ? BLUE : "#ffffff1f"} onPress={() => setFit(s.fit)}>
                    {!s.icon ? <Text style={{ fontSize: 16, fontWeight: "700", color: WHITE }}>1:1</Text> : null}
                  </Round>
                ))}
              </View>

              <Text accessibilityRole="header" style={{ fontSize: 17, color: WHITE, marginTop: 8 }}>Velocidade de reprodução</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {speeds.map((s) => (
                  <Pressable
                    key={s}
                    accessibilityRole="button"
                    accessibilityState={{ selected: speed === s }}
                    accessibilityLabel={`${s}x`}
                    onPress={() => {
                      tick();
                      changeSpeed(s);
                    }}
                    style={{ width: "31.5%", minHeight: 48, borderRadius: 6, alignItems: "center", justifyContent: "center", backgroundColor: speed === s ? BLUE : "#ffffff1f" }}
                  >
                    <Text style={{ fontSize: 17, color: WHITE }}>{s}x</Text>
                  </Pressable>
                ))}
              </View>

              <View style={{ height: 1, backgroundColor: "#ffffff33", marginTop: 8 }} />
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <SymbolView name={icons.mute} size={26} tintColor={WHITE} />
                <View style={{ flex: 1 }}>
                  <Slider label="Volume" valueText={`${Math.round(volume * 100)}%`} value={volume} onChange={changeVolume} color={WHITE} track="#ffffff55" />
                </View>
                <SymbolView name={icons.volume} size={26} tintColor={WHITE} />
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <SymbolView name={icons.sun} size={22} tintColor="#ffffff99" />
                <View style={{ flex: 1 }}>
                  <Slider label="Brilho" valueText={`${Math.round(bright * 100)}%`} value={bright} onChange={changeBrightness} color={WHITE} track="#ffffff55" />
                </View>
                <SymbolView name={icons.sun} size={28} tintColor={WHITE} />
              </View>

              <View style={{ height: 1, backgroundColor: "#ffffff33" }} />
              {onTransfer ? (
                <PanelRow
                  icon={icons.cloud}
                  label="Transferir para a nuvem"
                  onPress={() => {
                    setPanel(false);
                    onTransfer();
                  }}
                />
              ) : null}
              <PanelRow
                icon={icons.info}
                label="Detalhes do vídeo"
                onPress={() => {
                  setPanel(false);
                  onDetails();
                }}
              />
              {onDelete ? (
                <PanelRow
                  icon={icons.trash}
                  label="Eliminar vídeo"
                  danger
                  onPress={() => {
                    setPanel(false);
                    onDelete();
                  }}
                />
              ) : null}
            </ScrollView>
          </Pressable>
        </Pressable>
      ) : null}
    </View>
  );
}

function PanelRow({ icon, label, onPress, danger = false }: { icon: Glyph; label: string; onPress: () => void; danger?: boolean }) {
  const color = danger ? "#ff6b6b" : WHITE;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        tick();
        onPress();
      }}
      style={{ flexDirection: "row", alignItems: "center", gap: 14, minHeight: 48 }}
    >
      <SymbolView name={icon} size={24} tintColor={color} />
      <Text style={{ fontSize: 16, color }}>{label}</Text>
    </Pressable>
  );
}
