import { SymbolView } from "expo-symbols";
import { useEffect } from "react";
import { Modal, Text, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  ZoomIn,
} from "react-native-reanimated";

import { type FxKind, fxWords, useFx } from "@/lib/actionFx";
import { glyph, useSurface } from "@/lib/folders";
import { useReduceMotion } from "@/lib/motion";
import { space } from "@/lib/theme";

const LOOK: Record<FxKind, { color: string; symbol: ReturnType<typeof glyph> }> = {
  delete: { color: "#e5484d", symbol: glyph("trash.fill", "delete") },
  copy: { color: "#2f86de", symbol: glyph("doc.on.doc.fill", "content_copy") },
  move: { color: "#8275e0", symbol: glyph("arrow.right.circle.fill", "drive_file_move") },
  rename: { color: "#f0a020", symbol: glyph("pencil.circle.fill", "edit") },
  restore: { color: "#1a9e6e", symbol: glyph("arrow.uturn.backward.circle.fill", "restore_from_trash") },
  create: { color: "#1d6fe0", symbol: glyph("folder.fill.badge.plus", "create_new_folder") },
};

/** The same card for every file action: the file moves in the way of the action, then a check closes it. */
export function ActionFxHost() {
  const fx = useFx();
  const c = useSurface();
  const reduce = useReduceMotion();
  const t = useSharedValue(0);

  useEffect(() => {
    if (!fx || fx.done || reduce) {
      t.value = 0;
      return;
    }
    t.value = 0;
    t.value = withRepeat(withTiming(1, { duration: 650, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [fx?.kind, fx?.done, reduce, t, fx]);

  const kind = fx?.kind ?? "copy";
  // Each action moves its own way: delete shakes and sinks, copy pulses, move slides, rename tilts, restore rises.
  const motion = useAnimatedStyle(() => {
    const v = t.value;
    switch (kind) {
      case "delete":
        return { transform: [{ translateX: Math.sin(v * Math.PI * 4) * 4 }, { scale: 1 - v * 0.14 }], opacity: 1 - v * 0.35 };
      case "copy":
        return { transform: [{ scale: 1 + v * 0.18 }] };
      case "move":
        return { transform: [{ translateX: -14 + v * 28 }] };
      case "rename":
        return { transform: [{ rotate: `${-12 + v * 24}deg` }] };
      case "restore":
        return { transform: [{ translateY: 10 - v * 20 }] };
      default:
        return { transform: [{ scale: 0.9 + v * 0.2 }] };
    }
  });

  if (!fx) return null;
  const look = LOOK[fx.kind];
  const words = fxWords(fx.kind);

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={() => {}}>
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: space.margin, backgroundColor: "#00000066" }}>
      <Animated.View
        entering={FadeIn.duration(140)}
        exiting={FadeOut.duration(160)}
        accessibilityLiveRegion="polite"
        style={{ width: "100%", maxWidth: 300, backgroundColor: c.card, borderRadius: 26, padding: space.margin, alignItems: "center" }}
      >
        {fx.done ? (
          <Animated.View key="done" entering={ZoomIn.springify().damping(12)}>
            <SymbolView name={glyph("checkmark.circle.fill", "check_circle")} size={64} tintColor="#1a9e6e" />
          </Animated.View>
        ) : (
          <Animated.View key="doing" style={motion}>
            <SymbolView name={look.symbol} size={64} tintColor={look.color} />
          </Animated.View>
        )}
        <Text style={{ fontSize: 18, fontWeight: "700", color: c.text, marginTop: space.inset }}>{fx.done ? words.done : words.doing}</Text>
        <Text numberOfLines={1} style={{ fontSize: 14, color: c.muted, marginTop: space.stack, maxWidth: "100%" }}>
          {fx.count > 1 ? `${fx.count} itens` : fx.label}
        </Text>
      </Animated.View>
    </View>
    </Modal>
  );
}
