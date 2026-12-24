import { useEffect } from "react";
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from "react-native-svg";

import { tick } from "@/lib/haptics";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);

const SIZE = 120;
const RADIUS = 52;
const CIRCLE = 2 * Math.PI * RADIUS;
const CHECK = 70;

/**
 * The "done" mark: a ring that draws itself while it turns, then a tick that draws inside it. `onDone` is called
 * a moment after the tick is complete, so the screen can leave.
 */
export function SuccessMark({ onDone }: { onDone: () => void }) {
  const reduced = useReducedMotion();
  const ring = useSharedValue(0);
  const turn = useSharedValue(0);
  const tickDraw = useSharedValue(0);

  useEffect(() => {
    tick();
    if (reduced) {
      ring.value = 1;
      tickDraw.value = 1;
    } else {
      ring.value = withTiming(1, { duration: 560, easing: Easing.out(Easing.cubic) });
      turn.value = withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) });
      tickDraw.value = withDelay(480, withTiming(1, { duration: 300, easing: Easing.out(Easing.quad) }));
    }
    const timer = setTimeout(onDone, reduced ? 500 : 1150);
    return () => clearTimeout(timer);
  }, [reduced, ring, turn, tickDraw, onDone]);

  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 360}deg` }] }));
  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: CIRCLE * (1 - ring.value) }));
  const tickProps = useAnimatedProps(() => ({ strokeDashoffset: CHECK * (1 - tickDraw.value) }));

  return (
    <Animated.View accessibilityLabel="Confirmado" accessibilityRole="image" style={[{ width: SIZE, height: SIZE }, spin]}>
      <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
        <Defs>
          <LinearGradient id="mark" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#7bb6ff" />
            <Stop offset="1" stopColor="#1d6fe0" />
          </LinearGradient>
        </Defs>
        <AnimatedCircle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke="url(#mark)" strokeWidth={6} strokeLinecap="round" fill="none" strokeDasharray={CIRCLE} rotation={-90} origin={`${SIZE / 2}, ${SIZE / 2}`} animatedProps={ringProps} />
        <AnimatedPath d="M38 62 L53 77 L84 44" stroke="url(#mark)" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" fill="none" strokeDasharray={CHECK} animatedProps={tickProps} />
      </Svg>
    </Animated.View>
  );
}
