import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { useSurface } from "@/lib/folders";

const BLUE = "#0066ff";
/** The size the phone's own splash screen draws the symbol at: this page starts from it, so nothing jumps. */
const NATIVE_WIDTH = 96;

/**
 * The opening screen: the app's symbol, big and in the middle, and at the bottom "from" and the company (SUWISH),
 * as in the opening of the big apps. It starts from the phone's splash screen (the same small symbol, in the same
 * place) and grows to its size. When the app is ready it lets go like Pinterest's: the symbol gives a small
 * pop, then shrinks away into the middle while the page clears and the app shows through.
 */
export function LaunchScreen({ ready }: { ready: boolean }) {
  const c = useSurface();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [gone, setGone] = useState(false);

  const size = Math.min(240, width * 0.6);
  const start = NATIVE_WIDTH / size;
  const grow = useSharedValue(start);
  const breath = useSharedValue(0);
  const company = useSharedValue(0);
  const exit = useSharedValue(1);
  const logoOpacity = useSharedValue(1);
  const screen = useSharedValue(1);

  useEffect(() => {
    grow.value = withDelay(150, withTiming(1, { duration: 650, easing: Easing.out(Easing.cubic) }));
    company.value = withDelay(500, withTiming(1, { duration: 600, easing: Easing.out(Easing.quad) }));
    breath.value = withDelay(800, withRepeat(withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.quad) }), -1, true));
    return () => {
      cancelAnimation(grow);
      cancelAnimation(breath);
      cancelAnimation(company);
    };
  }, [grow, breath, company]);

  useEffect(() => {
    if (!ready) return;
    cancelAnimation(breath);
    // The company leaves first, the symbol pops and shrinks away, and the page clears behind it.
    company.value = withTiming(0, { duration: 140 });
    exit.value = withSequence(
      withTiming(1.12, { duration: 150, easing: Easing.out(Easing.quad) }),
      withTiming(0.12, { duration: 380, easing: Easing.in(Easing.cubic) }),
    );
    logoOpacity.value = withDelay(220, withTiming(0, { duration: 300 }));
    screen.value = withDelay(
      200,
      withTiming(0, { duration: 360, easing: Easing.inOut(Easing.quad) }, (finished) => {
        if (finished) scheduleOnRN(setGone, true);
      }),
    );
  }, [ready, breath, company, exit, logoOpacity, screen]);

  const page = useAnimatedStyle(() => ({ opacity: screen.value }));
  const symbol = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: grow.value * (1 + 0.03 * breath.value) * exit.value }],
  }));
  const from = useAnimatedStyle(() => ({ opacity: company.value, transform: [{ translateY: 8 * (1 - company.value) }] }));

  if (gone) return null;
  return (
    <Animated.View pointerEvents={ready ? "none" : "auto"} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, page]}>
      <View style={{ flex: 1, backgroundColor: c.page, alignItems: "center", justifyContent: "center" }}>
        <Animated.View style={symbol}>
          <Image source={require("../assets/omnia-symbol.png")} contentFit="contain" tintColor={BLUE} style={{ width: size, height: size * (380 / 355) }} />
        </Animated.View>

        {/* "from" and the company, small, at the bottom. */}
        <Animated.View style={[{ position: "absolute", left: 0, right: 0, bottom: insets.bottom + 48, alignItems: "center", gap: 6 }, from]}>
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
