import { useEffect } from "react";
import { View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";

import { useSurface } from "@/lib/folders";
import { space } from "@/lib/theme";

/**
 * Grey blocks in the shape of the posts that are coming, shown while the list is read from the server: a round
 * photo and a line for the name, the picture, and two lines of text. The blocks breathe softly; with reduced
 * motion they stay still.
 */
export function PostSkeletons({ count = 3 }: { count?: number }) {
  const c = useSurface();
  const reduced = useReducedMotion();
  const level = useSharedValue(1);

  useEffect(() => {
    if (reduced) return;
    level.value = withRepeat(withTiming(0.45, { duration: 800, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [reduced, level]);

  const pulse = useAnimatedStyle(() => ({ opacity: level.value }));
  const block = { backgroundColor: c.search } as const;

  return (
    <View accessibilityRole="progressbar" accessibilityLabel="A carregar publicações" accessibilityLiveRegion="polite">
      {Array.from({ length: count }, (_, i) => (
        <Animated.View key={i} style={[{ backgroundColor: c.card, borderRadius: 22, padding: space.inset, marginBottom: space.item }, pulse]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.item }}>
            <View style={[block, { width: 44, height: 44, borderRadius: 22 }]} />
            <View style={{ flex: 1, gap: 8 }}>
              <View style={[block, { width: "45%", height: 13, borderRadius: 7 }]} />
              <View style={[block, { width: "25%", height: 11, borderRadius: 6 }]} />
            </View>
          </View>
          {i % 2 === 0 ? <View style={[block, { width: "100%", aspectRatio: 4 / 3, borderRadius: 16, marginTop: space.item }]} /> : null}
          <View style={{ gap: 10, marginTop: space.item }}>
            <View style={[block, { width: "92%", height: 13, borderRadius: 7 }]} />
            <View style={[block, { width: "70%", height: 13, borderRadius: 7 }]} />
          </View>
        </Animated.View>
      ))}
    </View>
  );
}
