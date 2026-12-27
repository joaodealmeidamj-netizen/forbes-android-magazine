import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import type { ReactNode } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { type Glyph, glyph, useSurface } from "@/lib/folders";
import { useTabInsets } from "@/lib/tabInsets";
import { space } from "@/lib/theme";

/** A page of the Nuvem section: back button, title, and one quiet empty state until the Starbook Cloud server exists. */
export function CloudPage({ title, text, icon, emptyTitle, emptyText, children }: { title: string; text: string; icon: Glyph; emptyTitle: string; emptyText: string; children?: ReactNode }) {
  const insets = useTabInsets();
  const c = useSurface();

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.page }}
      keyboardShouldPersistTaps="handled"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingTop: insets.top + space.stack, paddingBottom: insets.bottom + space.group, paddingHorizontal: space.margin }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Voltar"
        onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
        style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: c.search, alignItems: "center", justifyContent: "center" }}
      >
        <SymbolView name={glyph("chevron.left", "arrow_back")} size={24} tintColor={c.text} />
      </Pressable>
      <Text accessibilityRole="header" style={{ fontSize: 30, fontWeight: "700", color: c.text, marginTop: space.item }}>{title}</Text>
      <Text style={{ fontSize: 15, color: c.muted, marginTop: space.stack }}>{text}</Text>
      {children}
      <View style={{ backgroundColor: c.card, borderRadius: 22, alignItems: "center", padding: space.group, marginTop: space.margin }}>
        <SymbolView name={icon} size={44} tintColor={c.muted} />
        <Text style={{ fontSize: 17, fontWeight: "700", color: c.text, marginTop: space.item }}>{emptyTitle}</Text>
        <Text style={{ fontSize: 14, color: c.muted, textAlign: "center", marginTop: space.stack }}>{emptyText}</Text>
      </View>
    </ScrollView>
  );
}
