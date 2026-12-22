import { useMemo, useRef, useState } from "react";
import { type LayoutChangeEvent, PanResponder, View } from "react-native";

type Props = {
  /** 0 to 1. */
  value: number;
  /** Called with 0 to 1 while the finger touches or drags. */
  onChange: (value: number) => void;
  onStart?: () => void;
  /** Called once the finger lifts, with the last value. */
  onEnd?: (value: number) => void;
  color: string;
  track: string;
  label: string;
  /** The label read out for the value, e.g. "50%". */
  valueText?: string;
};

/** A slider that jumps to a touch and follows a drag. */
export function Slider({ value, onChange, onStart, onEnd, color, track, label, valueText }: Props) {
  const [width, setWidth] = useState(0);
  const live = useRef({ width: 0, onChange, onStart, onEnd });
  live.current = { width, onChange, onStart, onEnd };

  const responder = useMemo(() => {
    let startX = 0;
    let last = 0;
    const at = (x: number) => {
      const w = live.current.width;
      return w ? Math.min(1, Math.max(0, x / w)) : 0;
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        startX = e.nativeEvent.locationX;
        last = at(startX);
        live.current.onStart?.();
        live.current.onChange(last);
      },
      onPanResponderMove: (_, g) => {
        last = at(startX + g.dx);
        live.current.onChange(last);
      },
      onPanResponderRelease: () => live.current.onEnd?.(last),
      onPanResponderTerminate: () => live.current.onEnd?.(last),
    });
  }, []);

  const share = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
  return (
    <View
      {...responder.panHandlers}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={valueText ? { text: valueText } : { min: 0, max: 100, now: Math.round(share * 100) }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(e) => {
        const next = Math.min(1, Math.max(0, share + (e.nativeEvent.actionName === "increment" ? 0.1 : -0.1)));
        onStart?.();
        onChange(next);
        onEnd?.(next);
      }}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      style={{ height: 40, justifyContent: "center" }}
    >
      <View pointerEvents="none" style={{ justifyContent: "center" }}>
        <View style={{ height: 4, borderRadius: 2, backgroundColor: track }}>
          <View style={{ width: `${share * 100}%`, height: 4, borderRadius: 2, backgroundColor: color }} />
        </View>
        <View style={{ position: "absolute", left: share * width - 8, width: 16, height: 16, borderRadius: 8, backgroundColor: "#ffffff" }} />
      </View>
    </View>
  );
}
