import { useEffect } from "react";
import { Text, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming } from "react-native-reanimated";

import { useSurface } from "@/lib/folders";
import { space } from "@/lib/theme";

function Row({ index, last }: { index: number; last: boolean }) {
  const c = useSurface();
  const reduced = useReducedMotion();
  const level = useSharedValue(1);
  // Each row starts a little after the one above, so the light runs down the list like a wave.
  useEffect(() => {
    if (reduced) return;
    level.value = withDelay(index * 130, withRepeat(withTiming(0.4, { duration: 700, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [reduced, index, level]);
  const pulse = useAnimatedStyle(() => ({ opacity: level.value }));
  const block = { backgroundColor: c.search } as const;
  // Name lines of different lengths, so the list does not look stamped.
  const widths = ["62%", "48%", "70%", "55%", "40%", "66%"] as const;
  return (
    <Animated.View style={[{ flexDirection: "row", alignItems: "center", gap: space.inset, minHeight: 64, paddingVertical: 8 }, pulse]}>
      <View style={[block, { width: 48, height: 48, borderRadius: 14 }]} />
      <View style={{ flex: 1, gap: 9 }}>
        <View style={[block, { width: widths[index % widths.length], height: 14, borderRadius: 7 }]} />
        <View style={[block, { width: last ? "22%" : "32%", height: 11, borderRadius: 6 }]} />
      </View>
    </Animated.View>
  );
}

/** Grey rows in the shape of the files that are coming, with a light that runs down them, while the phone is read. */
export function FileSkeleton({ count = 7, label }: { count?: number; label?: string }) {
  const c = useSurface();
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={label ?? "A procurar ficheiros"} accessibilityLiveRegion="polite">
      {Array.from({ length: count }, (_, i) => (
        <Row key={i} index={i} last={i === count - 1} />
      ))}
      {label ? <Text style={{ fontSize: 14, color: c.muted, textAlign: "center", marginTop: space.item }}>{label}</Text> : null}
    </View>
  );
}
