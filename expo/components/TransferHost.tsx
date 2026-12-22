import { SymbolView } from "expo-symbols";
import { useEffect } from "react";
import { Modal, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";

import { glyph, useSurface } from "@/lib/folders";
import { useTransfer } from "@/lib/transfer";
import { space } from "@/lib/theme";

const BLUE = "#1d6fe0";

/** The transfer card: an arrow that keeps moving toward the cloud (or back) and a bar that fills until it is done. */
export function TransferHost() {
  const transfer = useTransfer();
  const c = useSurface();
  const lift = useSharedValue(0);

  useEffect(() => {
    lift.value = withRepeat(withSequence(withTiming(-8, { duration: 500 }), withTiming(8, { duration: 500 })), -1, true);
  }, [lift]);
  const bounce = useAnimatedStyle(() => ({ transform: [{ translateY: lift.value }] }));

  if (!transfer) return null;
  const up = transfer.direction === "up";
  const percent = Math.round(transfer.progress * 100);

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={() => {}}>
      <View style={{ flex: 1, backgroundColor: "#00000088", alignItems: "center", justifyContent: "center", padding: space.margin }}>
        <View accessibilityLiveRegion="polite" style={{ width: "100%", maxWidth: 360, backgroundColor: c.card, borderRadius: 26, padding: space.margin, alignItems: "center" }}>
          {transfer.done ? (
            <SymbolView name={glyph("checkmark.circle.fill", "check_circle")} size={64} tintColor="#1a9e6e" />
          ) : (
            <Animated.View style={bounce}>
              <SymbolView name={up ? glyph("arrow.up.circle.fill", "arrow_circle_up") : glyph("arrow.down.circle.fill", "arrow_circle_down")} size={64} tintColor={BLUE} />
            </Animated.View>
          )}
          <Text style={{ fontSize: 19, fontWeight: "700", color: c.text, marginTop: space.inset }}>
            {transfer.done ? "Transferência concluída" : up ? "A transferir para a nuvem…" : "A transferir para o telefone…"}
          </Text>
          <Text numberOfLines={1} style={{ fontSize: 14, color: c.muted, marginTop: space.stack, maxWidth: "100%" }}>{transfer.title}</Text>
          <Text numberOfLines={1} style={{ fontSize: 13, color: c.muted, marginTop: 2 }}>Para {transfer.to}</Text>
          <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: percent }} style={{ alignSelf: "stretch", height: 8, borderRadius: 4, backgroundColor: c.search, marginTop: space.inset, overflow: "hidden" }}>
            <View style={{ width: `${percent}%`, height: 8, backgroundColor: transfer.done ? "#1a9e6e" : BLUE }} />
          </View>
          <Text style={{ fontSize: 13, color: c.muted, marginTop: space.stack }}>{percent}%</Text>
        </View>
      </View>
    </Modal>
  );
}
