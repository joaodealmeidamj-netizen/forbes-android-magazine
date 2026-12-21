import { Redirect } from "expo-router";
import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useOpenedDirectly } from "@/lib/openedDirectly";
import { palette } from "@/lib/theme";

const c = palette.light;

/** A white first-opening setup step: title and text in the middle, actions at the bottom. */
export function SetupPage({ step, icon, title, text, children }: { step: number; icon: string; title: string; text: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  // A setup step always follows the welcome page: opened on its own, the welcome page shows first.
  const openedDirectly = useOpenedDirectly();

  if (openedDirectly) return <Redirect href="/" />;

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }}>
        <Text style={{ color: c.mutedForeground, fontSize: 14 }}>Passo {step} de 2</Text>
        <View style={{ flexGrow: 1, justifyContent: "center", alignItems: "center", paddingVertical: 24 }}>
          <Text accessibilityElementsHidden importantForAccessibility="no" style={{ fontSize: 56 }}>{icon}</Text>
          <Text accessibilityRole="header" style={{ color: c.foreground, fontSize: 26, fontWeight: "700", textAlign: "center", marginTop: 24 }}>
            {title}
          </Text>
          <Text style={{ color: c.mutedForeground, fontSize: 16, lineHeight: 24, textAlign: "center", marginTop: 12 }}>{text}</Text>
        </View>
        {children}
      </ScrollView>
    </View>
  );
}
