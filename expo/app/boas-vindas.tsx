import { Image } from "expo-image";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { tick } from "@/lib/haptics";
import { finishOnboarding } from "@/lib/onboarding";
import { palette } from "@/lib/theme";

// The welcome page is always dark, whatever the phone's appearance.
const c = palette.dark;

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          paddingHorizontal: 20,
          paddingTop: insets.top + 20,
          paddingBottom: insets.bottom + 20,
        }}
      >
        <View
          style={{
            alignSelf: "center",
            width: "100%",
            maxWidth: 440,
            backgroundColor: c.card,
            borderRadius: 32,
            borderWidth: 1,
            borderColor: "#2a2a2a",
            padding: 20,
          }}
        >
          <View style={{ backgroundColor: "#fefefe", borderRadius: 22, aspectRatio: 1230 / 1280, overflow: "hidden" }}>
            <Image
              source={require("../assets/boas-vindas.png")}
              contentFit="cover"
              accessibilityIgnoresInvertColors
              accessibilityLabel="Uma pasta azul rodeada de ícones de ficheiros, fotografias, vídeo e mensagens"
              style={{ flex: 1 }}
            />
          </View>

          <Text
            accessibilityRole="header"
            style={{ color: c.foreground, fontSize: 32, lineHeight: 38, fontWeight: "700", textAlign: "center", marginTop: 28 }}
          >
            Bem-vindo à Omnia.
          </Text>
          <Text style={{ color: "#cfcfcf", fontSize: 18, lineHeight: 26, textAlign: "center", marginTop: 12 }}>
            Tudo o que importa, num só lugar.
          </Text>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Começar"
            onPress={() => {
              tick();
              finishOnboarding();
            }}
            style={({ pressed }) => ({
              backgroundColor: "#ffffff",
              borderRadius: 999,
              minHeight: 56,
              alignItems: "center",
              justifyContent: "center",
              marginTop: 28,
              opacity: pressed ? 0.85 : 1,
            })}
          >
            <Text style={{ color: "#000000", fontSize: 17, fontWeight: "700" }}>Começar</Text>
          </Pressable>

          <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", marginTop: 12 }}>
            <Pressable accessibilityRole="link" onPress={() => router.push("/politica")} style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 6 }}>
              <Text style={{ color: c.mutedForeground, fontSize: 14 }}>Política de Utilização</Text>
            </Pressable>
            <Text style={{ color: c.mutedForeground, fontSize: 14 }}>·</Text>
            <Pressable accessibilityRole="link" onPress={() => router.push("/privacidade")} style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 6 }}>
              <Text style={{ color: c.mutedForeground, fontSize: 14 }}>Privacidade</Text>
            </Pressable>
          </View>

          <Text style={{ color: c.mutedForeground, fontSize: 14, textAlign: "center", marginTop: 4 }}>OMNIA © 2026</Text>
        </View>
      </ScrollView>
    </View>
  );
}
