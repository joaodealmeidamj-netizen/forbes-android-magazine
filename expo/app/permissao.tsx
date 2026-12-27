import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import Animated, { FadeInDown, ReduceMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Glow } from "@/components/Glow";
import { requestAccess } from "@/lib/device";
import { serif } from "@/lib/fonts";
import { glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { finishOnboarding } from "@/lib/onboarding";
import { space } from "@/lib/theme";

const BLUE = "#4b5be0";
const reduce = ReduceMotion.System;

const reasons = [
  { icon: glyph("photo.on.rectangle", "photo_library"), color: "#f0a020", title: "Fotos e vídeos", text: "Para os ver e arrumar em pastas" },
  { icon: glyph("music.note", "music_note"), color: "#8275e0", title: "Música e documentos", text: "Para os abrir e encontrar depressa" },
  { icon: glyph("sparkles", "auto_fix_high"), color: "#1a9e6e", title: "Limpeza do espaço", text: "Para te mostrar o que ocupa mais" },
] as const;

/** The last step of the first opening: says what the access is for, then asks Android for it. Either answer opens the app. */
export default function PermissionScreen() {
  const insets = useSafeAreaInsets();
  const c = useSurface();
  const [busy, setBusy] = useState(false);

  const allow = async () => {
    if (busy) return;
    tick();
    setBusy(true);
    try {
      await requestAccess();
    } finally {
      // Whatever the answer, the app opens: access can be given later from any folder.
      finishOnboarding();
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.page }}>
      <StatusBar style="auto" />
      <Glow />
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + space.group, paddingBottom: insets.bottom + space.inset, paddingHorizontal: space.margin }}>
        <Text accessibilityRole="header" style={{ fontFamily: serif, fontSize: 34, lineHeight: 40, color: c.text }}>Dá acesso aos teus ficheiros</Text>
        <Text style={{ fontSize: 16, lineHeight: 23, color: c.muted, marginTop: space.stack }}>O Starbook organiza o que já tens no telemóvel. Nada sai daqui sem tu quereres.</Text>

        <View style={{ marginTop: space.group, gap: space.margin }}>
          {reasons.map((r, i) => (
            <Animated.View key={r.title} entering={FadeInDown.delay(150 + i * 120).duration(400).reduceMotion(reduce)} style={{ flexDirection: "row", alignItems: "center", gap: space.inset }}>
              <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: `${r.color}26`, alignItems: "center", justifyContent: "center" }}>
                <SymbolView name={r.icon} size={24} tintColor={r.color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: "700", color: c.text }}>{r.title}</Text>
                <Text style={{ fontSize: 14, color: c.muted, marginTop: 2 }}>{r.text}</Text>
              </View>
            </Animated.View>
          ))}
        </View>

        <View style={{ flex: 1 }} />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Permitir acesso"
          accessibilityState={{ busy }}
          onPress={() => void allow()}
          style={({ pressed }) => ({ backgroundColor: BLUE, borderRadius: 999, minHeight: 56, alignItems: "center", justifyContent: "center", marginTop: space.group, opacity: pressed || busy ? 0.85 : 1 })}
        >
          {busy ? <ActivityIndicator color="#ffffff" /> : <Text style={{ color: "#ffffff", fontSize: 17, fontWeight: "700" }}>Permitir acesso</Text>}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => {
            tick();
            finishOnboarding();
          }}
          style={{ minHeight: 52, alignItems: "center", justifyContent: "center", marginTop: space.stack }}
        >
          <Text style={{ fontSize: 16, color: c.muted }}>Agora não</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}
