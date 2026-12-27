import { Image } from "expo-image";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import Animated, { FadeIn, FadeInDown, ReduceMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Field } from "@/components/AccountFields";
import { phoneDigits, validPhone } from "@/lib/account";
import * as api from "@/lib/api.gen";
import { serif } from "@/lib/fonts";
import { glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { space } from "@/lib/theme";

const BLUE = "#4b5be0";
const reduce = ReduceMotion.System;

/** 923456789 shown as 923 456 789. */
const grouped = (digits: string) => digits.replace(/(\d{3})(?=\d)/g, "$1 ").trim();

/**
 * The page for every way into an account, as in WhatsApp: only the phone number (of Angola). The app always asks the
 * server if the number already has an account. If it has, the next page asks for the password; if not, it goes on to
 * create the account. The first opening, "Entrar", "Entrar noutra conta" and "Criar conta" all start here.
 */
export function NumberPage({ canGoBack }: { canGoBack: boolean }) {
  const insets = useSafeAreaInsets();
  const c = useSurface();
  const [phone, setPhone] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const ok = validPhone(phone);

  const next = async () => {
    if (busy) return;
    if (!ok) return setProblem("O número tem 9 algarismos e começa por 9.");
    setBusy(true);
    setProblem("");
    try {
      const { exists } = await api.checkPhone({ phone });
      router.push({ pathname: exists ? "/entrar" : "/criar-conta", params: { phone, fixed: "1" } });
    } catch (e) {
      const status = (e as { status?: number }).status;
      setProblem(status === 429 ? "Demasiados pedidos. Tenta de novo daqui a uns minutos." : "Não foi possível verificar o número. Verifica a internet e tenta de novo.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.page }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <StatusBar style="auto" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + (canGoBack ? space.stack : space.group), paddingBottom: insets.bottom + space.inset, paddingHorizontal: space.margin }}>
        {canGoBack ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Voltar" onPress={() => router.back()} hitSlop={12} style={{ alignSelf: "flex-start", minHeight: 44, justifyContent: "center", marginLeft: -4 }}>
            <SymbolView name={glyph("chevron.left", "arrow_back")} size={26} tintColor={c.text} />
          </Pressable>
        ) : null}
        <Animated.View entering={FadeIn.duration(450).reduceMotion(reduce)} style={{ alignItems: "center", marginTop: canGoBack ? space.stack : space.group }}>
          <Image source={require("../assets/omnia-symbol.png")} contentFit="contain" tintColor={c.text} accessibilityLabel="Starbook" style={{ width: 72, height: 77 }} />
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(150).duration(450).reduceMotion(reduce)} style={{ width: "100%", maxWidth: 440, alignSelf: "center" }}>
          <Text accessibilityRole="header" style={{ fontFamily: serif, fontSize: 32, lineHeight: 38, color: c.text, textAlign: "center", marginTop: space.margin }}>O teu número de telefone</Text>
          <Text style={{ fontSize: 16, lineHeight: 23, color: c.muted, textAlign: "center", marginTop: space.stack }}>O Starbook vê se este número já tem conta. Se tem, pede a senha; se não, ajuda-te a criar uma. É um número de Angola.</Text>

          <Field
            label="Número de telefone"
            prefix="+244"
            value={grouped(phoneDigits(phone))}
            onChangeText={(t) => {
              setPhone(phoneDigits(t).slice(0, 9));
              setProblem("");
            }}
            placeholder="9XX XXX XXX"
            keyboardType="phone-pad"
            autoComplete="tel"
            autoFocus
            returnKeyType="go"
            onSubmitEditing={() => void next()}
          />
          {problem ? <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, color: "#d64545", marginTop: space.inset }}>{problem}</Text> : null}
        </Animated.View>

        <View style={{ flex: 1 }} />

        <View style={{ width: "100%", maxWidth: 440, alignSelf: "center", marginTop: space.group }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Continuar"
            accessibilityState={{ disabled: !ok || busy }}
            onPress={() => {
              tick();
              void next();
            }}
            style={({ pressed }) => ({ backgroundColor: BLUE, borderRadius: 999, minHeight: 56, alignItems: "center", justifyContent: "center", opacity: !ok || busy ? 0.5 : pressed ? 0.85 : 1 })}
          >
            <Text style={{ color: "#ffffff", fontSize: 17, fontWeight: "700" }}>{busy ? "A verificar…" : "Continuar"}</Text>
          </Pressable>
          <Text style={{ color: c.muted, fontSize: 12, lineHeight: 18, textAlign: "center", marginTop: space.inset }}>
            Ao continuares, aceitas a{" "}
            <Text accessibilityRole="link" onPress={() => router.push("/politica")} style={{ textDecorationLine: "underline" }}>Política de Utilização</Text>
            {" "}e a{" "}
            <Text accessibilityRole="link" onPress={() => router.push("/privacidade")} style={{ textDecorationLine: "underline" }}>Privacidade</Text>.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** The first opening: there is nowhere to go back to. */
export default function WelcomeScreen() {
  return <NumberPage canGoBack={false} />;
}
