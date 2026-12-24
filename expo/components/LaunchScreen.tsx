import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { useSurface } from "@/lib/folders";
import { tempo } from "@/lib/motion";

/**
 * The opening screen: the app's symbol on the page color, in the same place as the phone's splash screen and the
 * page Quick view shows before the app's code arrives, with "from" and the company (SUWISH) small at the bottom. The symbol
 * breathes while the app gets ready, then lets go of the first page: it grows a little as the whole screen clears.
 */
export function LaunchScreen({ ready }: { ready: boolean }) {
  const c = useSurface();
  const insets = useSafeAreaInsets();
  const company = useSharedValue(0);
  const [gone, setGone] = useState(false);
  const breath = useSharedValue(0);
  const leaving = useSharedValue(0);

  useEffect(() => {
    company.value = withDelay(300, withTiming(1, { duration: 600, easing: Easing.out(Easing.quad) }));
    breath.value = withRepeat(
      withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
    return () => {
      cancelAnimation(breath);
      cancelAnimation(company);
    };
  }, [breath, company]);

  useEffect(() => {
    if (!ready) return;
    leaving.value = withSpring(1, { dampingRatio: 1, duration: tempo.card }, (finished) => {
      if (finished) scheduleOnRN(setGone, true);
    });
  }, [ready, leaving]);

  const screen = useAnimatedStyle(() => ({ opacity: 1 - leaving.value }));
  const symbol = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + 0.06 * breath.value + 0.25 * leaving.value }],
  }));

  const name = useAnimatedStyle(() => ({ opacity: company.value }));

  if (gone) return null;
  return (
    <Animated.View
      pointerEvents={ready ? "none" : "auto"}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, screen]}
    >
      <View
        style={{ flex: 1, backgroundColor: c.page, alignItems: "center", justifyContent: "center" }}
      >
        <Animated.View style={symbol}>
          <Image
            source={require("../assets/omnia-symbol.png")}
            contentFit="contain"
            tintColor={c.text}
            style={{ width: 96, height: 103 }}
          />
        </Animated.View>
        {/* "from" and the company, small, at the bottom. */}
        <Animated.View style={[{ position: "absolute", left: 0, right: 0, bottom: insets.bottom + 48, alignItems: "center", gap: 6 }, name]}>
          <Text style={{ fontSize: 15, color: c.muted }}>from</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Image source={require("../assets/suwish-mark.png")} contentFit="contain" style={{ width: 30, height: 29 }} />
            <Image source={require("../assets/suwish-name.png")} contentFit="contain" tintColor={c.text} style={{ width: 118, height: 19 }} />
          </View>
        </Animated.View>
      </View>
    </Animated.View>
  );
}
