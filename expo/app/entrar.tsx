import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Field } from "@/components/AccountFields";
import { lockedFor, signIn, useAccount } from "@/lib/account";
import { useCloud } from "@/lib/cloud";
import { glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { finishOnboarding, useOnboarding } from "@/lib/onboarding";
import { space, useAppColorScheme } from "@/lib/theme";

/** Signs in with the phone number or the Omnia ID, and the password. */
export default function EntrarScreen() {
  const insets = useSafeAreaInsets();
  const c = useSurface();
  const dark = useAppColorScheme() === "dark";
  const { myId } = useCloud();
  const { account, loaded } = useAccount();
  const onboarding = useOnboarding();
  const [who, setWho] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const blue = dark ? "#74b0ff" : "#1d6fe0";
  const onBlue = dark ? "#0d0d0d" : "#ffffff";
  const back = () => (router.canGoBack() ? router.back() : router.replace("/perfil"));

  const submit = async () => {
    if (busy) return;
    if (!who.trim() || !password) return setError("Escreve o número ou a Omnia ID, e a senha.");
    setBusy(true);
    setError("");
    try {
      const answer = await signIn(who, password, myId);
      if (answer === "ok") {
        if (!onboarding.done) finishOnboarding();
        return router.canGoBack() ? router.back() : router.replace("/");
      }
      setError(
        answer === "none"
          ? "Ainda não há nenhuma conta neste telefone. Cria uma conta primeiro."
          : answer === "unknown"
            ? "Não encontrámos uma conta com esse número ou ID."
            : answer === "locked"
              ? `Demasiadas tentativas. Tenta de novo daqui a ${lockedFor("password")} segundos.`
              : "A senha está errada.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.page }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + space.stack, paddingBottom: insets.bottom + space.group, paddingHorizontal: space.margin }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Voltar" onPress={back} hitSlop={12} style={{ alignSelf: "flex-start", minHeight: 44, justifyContent: "center" }}>
          <SymbolView name={glyph("chevron.left", "arrow_back")} size={26} tintColor={c.text} />
        </Pressable>

        <Text accessibilityRole="header" style={{ fontSize: 30, fontWeight: "700", color: c.text, marginTop: space.inset }}>Entrar na Omnia</Text>
        <Text style={{ fontSize: 15, color: c.muted, marginTop: space.stack }}>Usa o teu número de telefone ou a tua Omnia ID, com a senha.</Text>

        {loaded && !account ? (
          <View style={{ backgroundColor: c.card, borderRadius: 18, padding: space.inset, marginTop: space.margin }}>
            <Text style={{ fontSize: 14, color: c.muted }}>Ainda não há nenhuma conta neste telefone.</Text>
          </View>
        ) : null}

        <Field label="Número de telefone ou Omnia ID" value={who} onChangeText={setWho} placeholder="9XX XXX XXX ou OMN-XXXXXX" autoComplete="username" />
        <Field label="Senha" secret value={password} onChangeText={setPassword} placeholder="A tua senha" autoComplete="current-password" onSubmitEditing={submit} />

        {error ? (
          <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, color: "#d64545", marginTop: space.inset }}>{error}</Text>
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            tick();
            void submit();
          }}
          style={{ minHeight: 56, borderRadius: 28, backgroundColor: blue, alignItems: "center", justifyContent: "center", marginTop: space.group, opacity: busy ? 0.5 : 1 }}
        >
          <Text style={{ fontSize: 16, fontWeight: "700", color: onBlue }}>{busy ? "A entrar…" : "Entrar"}</Text>
        </Pressable>

        <View style={{ flex: 1 }} />
        <Pressable accessibilityRole="button" onPress={() => router.replace("/criar-conta")} style={{ alignItems: "center", minHeight: 48, justifyContent: "center", marginTop: space.group }}>
          <Text style={{ fontSize: 15, color: c.muted }}>
            Ainda não tens conta? <Text style={{ color: blue, fontWeight: "700" }}>Criar conta</Text>
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
