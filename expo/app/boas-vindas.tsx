import { Image } from "expo-image";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Pressable, ScrollView, Text, View } from "react-native";
import Animated, { FadeInDown, FadeIn, ReduceMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Glow } from "@/components/Glow";
import { serif } from "@/lib/fonts";
import { useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { space } from "@/lib/theme";

const BLUE = "#4b5be0";
const reduce = ReduceMotion.System;

/** The first page: the Starbook, one button to start, and a way in for those who already have an account. */
export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const c = useSurface();

  return (
    <View style={{ flex: 1, backgroundColor: c.page }}>
      <StatusBar style="auto" />
      <Glow />
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + space.group, paddingBottom: insets.bottom + space.inset, paddingHorizontal: space.margin }}>
        <View style={{ flexGrow: 1, alignItems: "center", justifyContent: "center", paddingBottom: space.group }}>
          <Animated.View entering={FadeIn.duration(500).reduceMotion(reduce)} style={{ alignItems: "center" }}>
            <Image source={require("../assets/omnia-symbol.png")} contentFit="contain" tintColor={c.text} accessibilityLabel="Starbook" style={{ width: 104, height: 98 }} />
            <Text accessibilityRole="header" style={{ fontFamily: serif, fontSize: 52, color: c.text, marginTop: space.margin }}>Starbook</Text>
          </Animated.View>
          <Animated.Text entering={FadeInDown.delay(250).duration(500).reduceMotion(reduce)} style={{ fontSize: 18, lineHeight: 26, color: c.muted, textAlign: "center", marginTop: space.item }}>
            Tudo o que importa,{"\n"}no teu telefone.
          </Animated.Text>
        </View>

        <Animated.View entering={FadeInDown.delay(450).duration(500).reduceMotion(reduce)} style={{ width: "100%", maxWidth: 440, alignSelf: "center" }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Começar"
            onPress={() => {
              tick();
              router.push("/criar-conta");
            }}
            style={({ pressed }) => ({ backgroundColor: BLUE, borderRadius: 999, minHeight: 56, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.85 : 1 })}
          >
            <Text style={{ color: "#ffffff", fontSize: 17, fontWeight: "700" }}>Começar</Text>
          </Pressable>

          <Pressable accessibilityRole="button" onPress={() => router.push("/entrar")} style={{ minHeight: 48, alignItems: "center", justifyContent: "center", marginTop: space.stack }}>
            <Text style={{ fontSize: 16, fontWeight: "600", color: BLUE }}>Já tenho conta. Entrar</Text>
          </Pressable>

          <Text style={{ color: c.muted, fontSize: 12, lineHeight: 18, textAlign: "center", marginTop: space.stack }}>
            Ao continuares, aceitas a{" "}
            <Text accessibilityRole="link" onPress={() => router.push("/politica")} style={{ textDecorationLine: "underline" }}>Política de Utilização</Text>
            {" "}e a{" "}
            <Text accessibilityRole="link" onPress={() => router.push("/privacidade")} style={{ textDecorationLine: "underline" }}>Privacidade</Text>.
          </Text>
          <Pressable accessibilityRole="button" onPress={() => router.push("/permissao")} hitSlop={8} style={{ minHeight: 40, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontSize: 13, color: c.muted }}>Continuar sem conta</Text>
          </Pressable>
        </Animated.View>
      </ScrollView>
    </View>
  );
}
