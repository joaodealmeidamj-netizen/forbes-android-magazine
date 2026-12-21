import { Image } from "expo-image";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { tick } from "@/lib/haptics";
import { finishOnboarding } from "@/lib/onboarding";
import { palette } from "@/lib/theme";

// The welcome page is always white, whatever the phone's appearance.
const c = palette.light;
// Matches the illustration's own background, so its edges don't show.
const white = "#fefefe";

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();

  return (
    <View style={{ flex: 1, backgroundColor: white }}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom + 12,
        }}
      >
        <Image
          source={require("../assets/omnia-logo.png")}
          contentFit="contain"
          contentPosition="left"
          accessibilityLabel="Omnia"
          style={{ width: 96, height: 40, marginLeft: 24 }}
        />

        <View style={{ flexGrow: 1, justifyContent: "center", width: "100%", maxWidth: 440, alignSelf: "center" }}>
          <Image
            source={require("../assets/boas-vindas.png")}
            contentFit="contain"
            accessibilityIgnoresInvertColors
            accessibilityLabel="Uma pasta azul rodeada de ícones de ficheiros, fotografias, vídeo e mensagens"
            style={{ width: "100%", aspectRatio: 1230 / 1280 }}
          />
        </View>

        <View style={{ width: "100%", maxWidth: 440, alignSelf: "center", paddingHorizontal: 24 }}>
          <Text
            accessibilityRole="header"
            style={{ color: c.foreground, fontSize: 32, lineHeight: 38, fontWeight: "700", textAlign: "center", marginTop: 28 }}
          >
            Bem-vindo à Omnia.
          </Text>
          <Text style={{ color: c.mutedForeground, fontSize: 18, lineHeight: 26, textAlign: "center", marginTop: 12 }}>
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
              backgroundColor: "#000000",
              borderRadius: 999,
              minHeight: 56,
              alignItems: "center",
              justifyContent: "center",
              marginTop: 28,
              opacity: pressed ? 0.85 : 1,
            })}
          >
            <Text style={{ color: "#ffffff", fontSize: 17, fontWeight: "700" }}>Começar</Text>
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
