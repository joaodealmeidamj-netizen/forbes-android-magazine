import { SymbolView } from "expo-symbols";
import { Pressable, Text, View } from "react-native";

import { glyph, useSurface } from "@/lib/folders";
import { space, useAppColorScheme } from "@/lib/theme";

const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

/** The dots that fill as the code is typed. */
export function CodeDots({ filled, length }: { filled: number; length: number }) {
  const dark = useAppColorScheme() === "dark";
  const blue = dark ? "#74b0ff" : "#1d6fe0";
  return (
    <View accessibilityLabel={`${filled} de ${length} números`} style={{ flexDirection: "row", justifyContent: "center", gap: space.inset }}>
      {Array.from({ length }, (_, i) => (
        <View key={i} style={{ width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: blue, backgroundColor: i < filled ? blue : "transparent" }} />
      ))}
    </View>
  );
}

/** A round number pad, 1 to 9, then 0 and delete. */
export function Keypad({ onKey, onErase }: { onKey: (key: string) => void; onErase: () => void }) {
  const c = useSurface();
  const round = { width: 84, height: 84, borderRadius: 42, backgroundColor: c.card, alignItems: "center", justifyContent: "center" } as const;
  return (
    <View style={{ width: 288, flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: space.inset }}>
      {keys.map((k) => (
        <Pressable key={k} accessibilityRole="button" accessibilityLabel={k} onPress={() => onKey(k)} style={round}>
          <Text style={{ fontSize: 30, fontWeight: "500", color: c.text }}>{k}</Text>
        </Pressable>
      ))}
      <View style={{ width: 84, height: 84 }} />
      <Pressable accessibilityRole="button" accessibilityLabel="0" onPress={() => onKey("0")} style={round}>
        <Text style={{ fontSize: 30, fontWeight: "500", color: c.text }}>0</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Apagar" onPress={onErase} style={{ width: 84, height: 84, alignItems: "center", justifyContent: "center" }}>
        <SymbolView name={glyph("delete.left", "backspace")} size={28} tintColor={c.text} />
      </Pressable>
    </View>
  );
}
