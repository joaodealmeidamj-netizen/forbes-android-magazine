import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { useSurface } from "@/lib/folders";
import { tempo } from "@/lib/motion";

/**
 * Omnia's opening screen: the symbol on the page color, in the same place as the phone's splash screen and the
 * page Quick view shows before the app's code arrives. It breathes while the app gets ready, then lets go of the
 * first page: the symbol grows a little as the whole screen clears.
 */
export function LaunchScreen({ ready }: { ready: boolean }) {
  const c = useSurface();
  const [gone, setGone] = useState(false);
  const breath = useSharedValue(0);
  const leaving = useSharedValue(0);

  useEffect(() => {
    breath.value = withRepeat(
      withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
    return () => cancelAnimation(breath);
  }, [breath]);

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
      </View>
    </Animated.View>
  );
}
