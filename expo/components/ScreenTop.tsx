import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { glyph, useSurface } from "@/lib/folders";
import { space } from "@/lib/theme";

/** The top of a page opened from another: a round back button, the title, and room for a button on the right. */
export function ScreenTop({ title, right }: { title: string; right?: ReactNode }) {
  const c = useSurface();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.item, paddingTop: insets.top + space.stack, paddingHorizontal: space.margin, paddingBottom: space.stack }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Voltar" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.card, alignItems: "center", justifyContent: "center" }}>
        <SymbolView name={glyph("chevron.left", "arrow_back")} size={22} tintColor={c.text} />
      </Pressable>
      <Text accessibilityRole="header" numberOfLines={1} style={{ flex: 1, fontSize: 20, fontWeight: "700", color: c.text }}>{title}</Text>
      {right}
    </View>
  );
}
