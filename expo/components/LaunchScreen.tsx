import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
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

import { tempo } from "@/lib/motion";

// The company's logo: the symbol and, beside it, the name. The name is cut from the same logo so the lettering is exact.
const MARK = { width: 96, height: 93 }; // 618 × 596, shown at the width of the phone's own splash screen
const NAME = { width: 191, height: 31 }; // 1247 × 200
const GAP = 16;
const ROW = MARK.width + GAP + NAME.width;

/**
 * The opening screen: it begins exactly as the phone's splash screen (the symbol alone, in the centre, on white),
 * then the name slides in beside it while the pair settles in the middle. It breathes while the app gets ready,
 * then lets go of the first page: the logo grows a little as the whole screen clears.
 */
export function LaunchScreen({ ready }: { ready: boolean }) {
  const [gone, setGone] = useState(false);
  const { width } = useWindowDimensions();
  const fit = Math.min(1, (width - 48) / ROW);
  const breath = useSharedValue(0);
  const name = useSharedValue(0);
  const leaving = useSharedValue(0);

  useEffect(() => {
    name.value = withDelay(250, withTiming(1, { duration: 650, easing: Easing.out(Easing.cubic) }));
    breath.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.quad) }), -1, true);
    return () => {
      cancelAnimation(breath);
      cancelAnimation(name);
    };
  }, [breath, name]);

  useEffect(() => {
    if (!ready) return;
    leaving.value = withSpring(1, { dampingRatio: 1, duration: tempo.card }, (finished) => {
      if (finished) scheduleOnRN(setGone, true);
    });
  }, [ready, leaving]);

  const screen = useAnimatedStyle(() => ({ opacity: 1 - leaving.value }));
  // Before the name shows, the row is shifted so the symbol alone sits in the centre, where the splash screen put it.
  const row = useAnimatedStyle(() => ({
    transform: [{ translateX: ((GAP + NAME.width) / 2) * (1 - name.value) }, { scale: fit * (1 + 0.04 * breath.value + 0.25 * leaving.value) }],
  }));
  const label = useAnimatedStyle(() => ({ opacity: name.value, transform: [{ translateX: -14 * (1 - name.value) }] }));

  if (gone) return null;
  return (
    <Animated.View
      pointerEvents={ready ? "none" : "auto"}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, screen]}
    >
      <View style={{ flex: 1, backgroundColor: "#ffffff", alignItems: "center", justifyContent: "center" }}>
        <Animated.View style={[{ flexDirection: "row", alignItems: "center", gap: GAP }, row]}>
          <Image source={require("../assets/suwish-mark.png")} contentFit="contain" style={MARK} />
          <Animated.View style={label}>
            <Image source={require("../assets/suwish-name.png")} contentFit="contain" style={NAME} />
          </Animated.View>
        </Animated.View>
      </View>
    </Animated.View>
  );
}
