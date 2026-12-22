import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, AppState, FlatList, Pressable, Text, useWindowDimensions, View } from "react-native";
import { GestureDetector, useExclusiveGestures, usePanGesture, usePinchGesture, useSimultaneousGestures, useTapGesture } from "react-native-gesture-handler";
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import { Slider } from "@/components/Slider";
import { fileExtension, type MediaFile, shortDate, sizeText } from "@/lib/device";
import { type Glyph, glyph } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { brightnessAvailable, immersive, readBrightness, resetBrightness, writeBrightness } from "@/lib/videoDevice";

const WHITE = "#ffffff";
const FADED = "#ffffffb3";
const MAX_ZOOM = 6;
const DOUBLE_TAP_ZOOM = 2.5;

const icons = {
  back: glyph("chevron.left", "arrow_back"),
  share: glyph("square.and.arrow.up", "share"),
  sun: glyph("sun.max.fill", "light_mode"),
  rotate: glyph("rotate.right", "rotate_right"),
  info: glyph("info.circle", "info"),
  trash: glyph("trash", "delete"),
  cloud: glyph("icloud.and.arrow.up", "cloud_upload"),
  auto: glyph("sparkles", "auto_awesome"),
};

const clamp = (n: number, min: number, max: number) => {
  "worklet";
  return Math.min(max, Math.max(min, n));
};

export type PhotoItem = { uri: string; title: string; file?: MediaFile };

type PageProps = {
  item: PhotoItem;
  width: number;
  height: number;
  /** Quarter turns of the picture, 0 to 3. */
  turns: number;
  /** Only the page on view reports its zoom and keeps it. */
  active: boolean;
  onToggleControls: () => void;
  onZoomChange: (zoomed: boolean) => void;
};

/** One photo: pinch to zoom, drag it around when zoomed, double-tap to zoom in or back out, tap for the controls. */
function PhotoPage({ item, width, height, turns, active, onToggleControls, onZoomChange }: PageProps) {
  const scale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const startScale = useSharedValue(1);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  // The size the picture really takes on the page, to know how far it can be dragged.
  const bounds = useSharedValue({ w: width, h: height, pw: width, ph: height });
  const [natural, setNatural] = useState(item.file?.width && item.file.height ? { w: item.file.width, h: item.file.height } : null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [zoomed, setZoomed] = useState(false);

  const odd = turns % 2 === 1;
  const boxW = odd ? height : width;
  const boxH = odd ? width : height;
  const fit = natural ? Math.min(boxW / natural.w, boxH / natural.h) : 1;
  const shownW = natural ? natural.w * fit : boxW;
  const shownH = natural ? natural.h * fit : boxH;

  useEffect(() => {
    bounds.value = { w: odd ? shownH : shownW, h: odd ? shownW : shownH, pw: width, ph: height };
  }, [bounds, odd, shownW, shownH, width, height]);

  const report = useCallback(
    (z: boolean) => {
      setZoomed(z);
      if (active) onZoomChange(z);
    },
    [active, onZoomChange],
  );

  // Back to the whole picture when the page leaves the screen or the picture turns.
  useEffect(() => {
    cancelAnimation(scale);
    cancelAnimation(tx);
    cancelAnimation(ty);
    scale.value = 1;
    tx.value = 0;
    ty.value = 0;
    setZoomed(false);
    if (active) onZoomChange(false);
  }, [active, turns, scale, tx, ty, onZoomChange]);

  const limit = (x: number, y: number, s: number) => {
    "worklet";
    const b = bounds.value;
    const mx = Math.max(0, (b.w * s - b.pw) / 2);
    const my = Math.max(0, (b.h * s - b.ph) / 2);
    return { x: clamp(x, -mx, mx), y: clamp(y, -my, my) };
  };
  const home = () => {
    "worklet";
    scale.value = withTiming(1, { duration: 220 });
    tx.value = withTiming(0, { duration: 220 });
    ty.value = withTiming(0, { duration: 220 });
  };

  const pinch = usePinchGesture({
    onBegin: () => {
      "worklet";
      cancelAnimation(scale);
      cancelAnimation(tx);
      cancelAnimation(ty);
      startScale.value = scale.value;
      startX.value = tx.value;
      startY.value = ty.value;
    },
    onUpdate: (e) => {
      "worklet";
      const next = clamp(startScale.value * e.scale, 0.7, MAX_ZOOM);
      const ratio = next / startScale.value;
      // The point under the fingers stays under the fingers.
      const fx = e.focalX - bounds.value.pw / 2;
      const fy = e.focalY - bounds.value.ph / 2;
      const moved = limit(fx - (fx - startX.value) * ratio, fy - (fy - startY.value) * ratio, next);
      scale.value = next;
      tx.value = moved.x;
      ty.value = moved.y;
    },
    onDeactivate: () => {
      "worklet";
      if (scale.value < 1.02) {
        home();
        scheduleOnRN(report, false);
      } else {
        scheduleOnRN(report, true);
      }
    },
  });

  const pan = usePanGesture({
    enabled: zoomed,
    maxPointers: 1,
    minDistance: 4,
    onBegin: () => {
      "worklet";
      cancelAnimation(tx);
      cancelAnimation(ty);
      startX.value = tx.value;
      startY.value = ty.value;
    },
    onUpdate: (e) => {
      "worklet";
      const moved = limit(startX.value + e.translationX, startY.value + e.translationY, scale.value);
      tx.value = moved.x;
      ty.value = moved.y;
    },
  });

  const doubleTap = useTapGesture({
    numberOfTaps: 2,
    maxDistance: 24,
    onActivate: (e) => {
      "worklet";
      if (scale.value > 1.05) {
        home();
        scheduleOnRN(report, false);
        return;
      }
      const fx = e.x - bounds.value.pw / 2;
      const fy = e.y - bounds.value.ph / 2;
      const moved = limit(fx * (1 - DOUBLE_TAP_ZOOM), fy * (1 - DOUBLE_TAP_ZOOM), DOUBLE_TAP_ZOOM);
      scale.value = withTiming(DOUBLE_TAP_ZOOM, { duration: 240 });
      tx.value = withTiming(moved.x, { duration: 240 });
      ty.value = withTiming(moved.y, { duration: 240 });
      scheduleOnRN(report, true);
    },
  });
  const singleTap = useTapGesture({
    numberOfTaps: 1,
    maxDistance: 12,
    onActivate: () => {
      "worklet";
      scheduleOnRN(onToggleControls);
    },
  });
  const taps = useExclusiveGestures(doubleTap, singleTap);
  const gesture = useSimultaneousGestures(pinch, pan, taps);

  const moving = useAnimatedStyle(() => ({ transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: scale.value }] }));

  return (
    <GestureDetector gesture={gesture}>
      <View accessible accessibilityLabel={item.title} accessibilityHint="Toca duas vezes para ampliar" style={{ width, height, overflow: "hidden", backgroundColor: "#000000" }}>
        <Animated.View style={[{ width, height, alignItems: "center", justifyContent: "center" }, moving]}>
          <View style={{ width: boxW, height: boxH, transform: [{ rotate: `${turns * 90}deg` }] }}>
            <Image
              source={{ uri: item.uri }}
              contentFit="contain"
              transition={120}
              style={{ width: "100%", height: "100%" }}
              onLoadStart={() => setState("loading")}
              onLoad={(e) => {
                if (e.source.width > 0 && e.source.height > 0) setNatural({ w: e.source.width, h: e.source.height });
                setState("ready");
              }}
              onError={() => setState("error")}
            />
          </View>
        </Animated.View>
        {state === "loading" ? (
          <View pointerEvents="none" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center" }}>
            <ActivityIndicator size="large" color={WHITE} />
          </View>
        ) : null}
        {state === "error" ? (
          <View pointerEvents="none" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center", paddingHorizontal: 32 }}>
            <Text style={{ fontSize: 17, fontWeight: "700", color: WHITE, textAlign: "center" }}>Não foi possível abrir esta fotografia</Text>
            <Text style={{ fontSize: 14, color: FADED, textAlign: "center", marginTop: 6 }}>O ficheiro pode ter sido movido ou estar danificado.</Text>
          </View>
        ) : null}
      </View>
    </GestureDetector>
  );
}

function Round({ icon, label, onPress, size = 44 }: { icon: Glyph; label: string; onPress: () => void; size?: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        tick();
        onPress();
      }}
      hitSlop={6}
      style={({ pressed }) => ({ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", backgroundColor: "#00000066", opacity: pressed ? 0.6 : 1 })}
    >
      <SymbolView name={icon} size={size * 0.5} tintColor={WHITE} />
    </Pressable>
  );
}

function Action({ icon, label, onPress, active = false, danger = false }: { icon: Glyph; label: string; onPress: () => void; active?: boolean; danger?: boolean }) {
  const color = danger ? "#ff6b6b" : active ? "#6ea8ff" : WHITE;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      onPress={() => {
        tick();
        onPress();
      }}
      style={({ pressed }) => ({ alignItems: "center", gap: 4, minWidth: 64, minHeight: 56, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}
    >
      <SymbolView name={icon} size={26} tintColor={color} />
      <Text style={{ fontSize: 12, color }}>{label}</Text>
    </Pressable>
  );
}

export type PhotoViewerProps = {
  items: PhotoItem[];
  startUri: string;
  /** A date to show when the phone does not know the photo's own. */
  date?: string;
  /** Whether this photo's real file can be shared or deleted. */
  canEdit: (item: PhotoItem) => boolean;
  onBack: () => void;
  onDetails: (item: PhotoItem) => void;
  onShare: (item: PhotoItem) => void;
  onTransfer?: (item: PhotoItem) => void;
  onDelete: (item: PhotoItem) => void;
};

/** The photo viewer: a black page where the photo comes first, with swiping between photos, zoom and brightness. */
export function PhotoViewer({ items, startUri, date, canEdit, onBack, onDetails, onShare, onTransfer, onDelete }: PhotoViewerProps) {
  const insets = useSafeAreaInsets();
  const win = useWindowDimensions();
  const [currentUri, setCurrentUri] = useState(startUri);
  const [controls, setControls] = useState(true);
  const [zoomed, setZoomed] = useState(false);
  const [turned, setTurned] = useState<Record<string, number>>({});
  const [brightPanel, setBrightPanel] = useState(false);
  const [bright, setBright] = useState(0.5);

  const start = Math.max(0, items.findIndex((i) => i.uri === startUri));
  const index = Math.max(0, items.findIndex((i) => i.uri === currentUri));
  const item = items[index] ?? items[0];

  // Full screen: the phone's own buttons stay hidden, and the brightness goes back to normal when leaving.
  useEffect(() => {
    immersive(true);
    const again = setTimeout(() => immersive(true), 400);
    const watch = AppState.addEventListener("change", (state) => state === "active" && immersive(true));
    let current = true;
    readBrightness().then((v) => current && setBright(v));
    return () => {
      current = false;
      clearTimeout(again);
      watch.remove();
      immersive(false);
      void resetBrightness();
    };
  }, []);

  const toggleControls = useCallback(() => {
    setControls((c) => !c);
    setBrightPanel(false);
  }, []);
  const onZoomChange = useCallback((z: boolean) => setZoomed(z), []);

  const changeBrightness = (v: number) => {
    const next = Math.min(1, Math.max(0.02, v));
    setBright(next);
    void writeBrightness(next);
  };
  const automatic = async () => {
    await resetBrightness();
    setBright(await readBrightness());
  };

  if (!item) return <View style={{ flex: 1, backgroundColor: "#000000" }} />;

  const file = item.file;
  const meta = file
    ? [
        (file.mime ?? "").split("/")[1]?.toUpperCase() || fileExtension(file.name).toUpperCase(),
        file.size ? sizeText(file.size) : "",
        file.width && file.height ? `${file.width} × ${file.height}` : "",
        shortDate(file.createdAt),
      ]
        .filter(Boolean)
        .join(" · ")
    : (date ?? "");
  const editable = canEdit(item);
  const side = Math.max(insets.left, insets.right, 0) + 16;

  return (
    <View style={{ flex: 1, backgroundColor: "#000000" }}>
      <StatusBar hidden />

      <FlatList
        data={items}
        keyExtractor={(i) => i.uri}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEnabled={!zoomed}
        initialScrollIndex={start}
        getItemLayout={(_, i) => ({ length: win.width, offset: win.width * i, index: i })}
        initialNumToRender={1}
        windowSize={3}
        maxToRenderPerBatch={2}
        removeClippedSubviews
        extraData={{ currentUri, turned, width: win.width, height: win.height }}
        onMomentumScrollEnd={(e) => {
          const at = Math.round(e.nativeEvent.contentOffset.x / win.width);
          const next = items[at];
          if (next && next.uri !== currentUri) {
            setCurrentUri(next.uri);
            setZoomed(false);
          }
        }}
        onScrollToIndexFailed={() => {}}
        renderItem={({ item: page }) => (
          <PhotoPage
            item={page}
            width={win.width}
            height={win.height}
            turns={turned[page.uri] ?? 0}
            active={page.uri === item.uri}
            onToggleControls={toggleControls}
            onZoomChange={onZoomChange}
          />
        )}
      />

      {/* Without a way to change the phone's brightness, the picture is dimmed instead. */}
      {!brightnessAvailable && bright < 1 ? <View pointerEvents="none" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "#000000", opacity: (1 - bright) * 0.85 }} /> : null}

      {controls ? (
        <>
          <LinearGradient pointerEvents="box-none" colors={["#000000b3", "#00000000"]} style={{ position: "absolute", top: 0, left: 0, right: 0, flexDirection: "row", alignItems: "center", gap: 12, paddingTop: Math.max(insets.top, 8) + 4, paddingBottom: 28, paddingLeft: side, paddingRight: side }}>
            <Round icon={icons.back} label="Voltar" onPress={onBack} />
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} accessibilityRole="header" style={{ fontSize: 16, fontWeight: "600", color: WHITE }}>{item.title}</Text>
              {meta ? <Text numberOfLines={1} style={{ fontSize: 12, color: FADED, marginTop: 1 }}>{meta}</Text> : null}
            </View>
            {items.length > 1 ? <Text accessibilityLabel={`Fotografia ${index + 1} de ${items.length}`} style={{ fontSize: 13, color: FADED }}>{index + 1} de {items.length}</Text> : null}
          </LinearGradient>

          <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}>
            {brightPanel ? (
              <View style={{ marginHorizontal: side, marginBottom: 8, paddingVertical: 8, paddingHorizontal: 16, borderRadius: 20, backgroundColor: "#1b1b1fee", gap: 2 }}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                  <Text style={{ fontSize: 14, fontWeight: "600", color: WHITE }}>Brilho do ecrã · {Math.round(bright * 100)}%</Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Brilho automático"
                    onPress={() => {
                      tick();
                      void automatic();
                    }}
                    style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 40, paddingHorizontal: 8 }}
                  >
                    <SymbolView name={icons.auto} size={18} tintColor="#6ea8ff" />
                    <Text style={{ fontSize: 14, color: "#6ea8ff" }}>Automático</Text>
                  </Pressable>
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <SymbolView name={icons.sun} size={18} tintColor="#ffffff99" />
                  <View style={{ flex: 1 }}>
                    <Slider label="Brilho do ecrã" valueText={`${Math.round(bright * 100)}%`} value={bright} onChange={changeBrightness} color={WHITE} track="#ffffff55" />
                  </View>
                  <SymbolView name={icons.sun} size={26} tintColor={WHITE} />
                </View>
              </View>
            ) : null}
            <LinearGradient colors={["#00000000", "#000000b3"]} style={{ flexDirection: "row", justifyContent: "space-around", paddingTop: 28, paddingBottom: Math.max(insets.bottom, 8) + 8, paddingLeft: side, paddingRight: side }}>
              {editable ? <Action icon={icons.share} label="Partilhar" onPress={() => onShare(item)} /> : null}
              {editable && onTransfer ? <Action icon={icons.cloud} label="Nuvem" onPress={() => onTransfer(item)} /> : null}
              <Action icon={icons.sun} label="Brilho" active={brightPanel} onPress={() => setBrightPanel((v) => !v)} />
              <Action icon={icons.rotate} label="Rodar" onPress={() => setTurned((t) => ({ ...t, [item.uri]: ((t[item.uri] ?? 0) + 1) % 4 }))} />
              <Action icon={icons.info} label="Detalhes" onPress={() => onDetails(item)} />
              {editable ? <Action icon={icons.trash} label="Eliminar" danger onPress={() => onDelete(item)} /> : null}
            </LinearGradient>
          </View>
        </>
      ) : null}
    </View>
  );
}
