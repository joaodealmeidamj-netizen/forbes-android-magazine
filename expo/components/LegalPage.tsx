import { Redirect, router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useThemeColors } from "@/lib/theme";

type Props = { title: string; sections: { heading: string; text: string }[] };

/** A plain text page, used for the usage policy and the privacy notice. */
export function LegalPage({ title, sections }: Props) {
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  // These pages are only ever reached from a link. Opened with nothing behind them
  // (a reload or a restored address), they would trap the reader, so the app opens normally instead.
  const [openedDirectly] = useState(() => !router.canGoBack());

  if (openedDirectly) return <Redirect href="/" />;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.background }}
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 32, paddingHorizontal: 20 }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Voltar"
        onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
        style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}
      >
        <Text style={{ color: c.primary, fontSize: 17 }}>‹ Voltar</Text>
      </Pressable>

      <Text accessibilityRole="header" style={{ color: c.foreground, fontSize: 30, lineHeight: 36, fontWeight: "700", marginTop: 8 }}>
        {title}
      </Text>
      <Text style={{ color: c.mutedForeground, fontSize: 14, marginTop: 8 }}>
        Texto provisório. Será substituído pela versão final antes do lançamento.
      </Text>

      {sections.map((s) => (
        <View key={s.heading} style={{ marginTop: 24 }}>
          <Text style={{ color: c.foreground, fontSize: 19, fontWeight: "600" }}>{s.heading}</Text>
          <Text style={{ color: c.foreground, fontSize: 16, lineHeight: 24, marginTop: 6 }}>{s.text}</Text>
        </View>
      ))}
    </ScrollView>
  );
}
