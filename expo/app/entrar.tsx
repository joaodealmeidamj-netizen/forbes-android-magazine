import { router, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Field } from "@/components/AccountFields";
import { lockedFor, signIn } from "@/lib/account";
import { useCloud } from "@/lib/cloud";
import { glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { serif } from "@/lib/fonts";
import { useOnboarding } from "@/lib/onboarding";
import { space } from "@/lib/theme";

/** Signs in with the phone number or the Starbook ID, and the password. */
export default function EntrarScreen() {
  const insets = useSafeAreaInsets();
  const c = useSurface();
  const { myId } = useCloud();
  const onboarding = useOnboarding();
  // Coming from the account list, the number is already filled in.
  const { phone, fixed } = useLocalSearchParams<{ phone?: string; fixed?: string }>();
  // From the first page the number is already confirmed: only the password is asked.
  const onlyPassword = fixed === "1" && Boolean(phone);
  const [who, setWho] = useState(phone ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const blue = "#4b5be0";
  const onBlue = "#ffffff";
  const back = () => (router.canGoBack() ? router.back() : router.replace(onboarding.done ? "/perfil" : "/boas-vindas"));

  const submit = async () => {
    if (busy) return;
    if (!who.trim() || !password) return setError(onlyPassword ? "Escreve a tua senha." : "Escreve o número ou o Starbook ID, e a senha.");
    setBusy(true);
    setError("");
    try {
      const answer = await signIn(who, password, myId);
      if (answer === "ok") {
        // In the first opening the access to the files comes next; otherwise back to where the person was.
        if (!onboarding.done) return router.replace("/permissao");
        return router.canGoBack() ? router.back() : router.replace("/");
      }
      setError(
        answer === "unknown"
          ? "Escreve o número de telefone com 9 algarismos, a começar por 9, ou a tua Starbook ID."
          : answer === "unknown-id"
            ? "Neste telefone ainda não entraste com essa Starbook ID. Entra com o número de telefone."
            : answer === "locked"
              ? `Demasiadas tentativas. Tenta de novo daqui a ${lockedFor("password")} segundos.`
              : answer === "offline"
                ? "Não foi possível ligar ao Starbook. Verifica a internet e tenta de novo."
                : "O número ou a senha não estão certos.",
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

        {onlyPassword ? (
          <>
            <Text accessibilityRole="header" style={{ fontFamily: serif, fontSize: 34, color: c.text, marginTop: space.inset }}>Bem-vindo de volta</Text>
            <Text style={{ fontSize: 16, color: c.muted, marginTop: space.stack }}>Já tens conta com este número. Escreve a senha para entrares.</Text>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: c.card, borderRadius: 16, paddingHorizontal: space.inset, minHeight: 58, marginTop: space.margin }}>
              <Text style={{ fontSize: 18, fontWeight: "700", color: c.text }}>+244 {(phone ?? "").replace(/(\d{3})(?=\d)/g, "$1 ").trim()}</Text>
              <Pressable accessibilityRole="button" onPress={back} hitSlop={10}>
                <Text style={{ fontSize: 15, fontWeight: "600", color: blue }}>Mudar</Text>
              </Pressable>
            </View>
          </>
        ) : (
          <>
            <Text accessibilityRole="header" style={{ fontFamily: serif, fontSize: 34, color: c.text, marginTop: space.inset }}>Entrar no Starbook</Text>
            <Text style={{ fontSize: 15, color: c.muted, marginTop: space.stack }}>Usa o teu número de telefone ou a tua Starbook ID, com a senha.</Text>
            <Field label="Número de telefone ou Starbook ID" value={who} onChangeText={setWho} placeholder="9XX XXX XXX ou OMN1234567" autoComplete="username" />
          </>
        )}
        <Field label="Senha" secret value={password} onChangeText={setPassword} placeholder="A tua senha" autoComplete="current-password" autoFocus={Boolean(phone)} onSubmitEditing={submit} />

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
        {onlyPassword ? null : <Pressable accessibilityRole="button" onPress={() => router.replace("/criar-conta")} style={{ alignItems: "center", minHeight: 48, justifyContent: "center", marginTop: space.group }}>
          <Text style={{ fontSize: 15, color: c.muted }}>
            Ainda não tens conta? <Text style={{ color: blue, fontWeight: "700" }}>Criar conta</Text>
          </Text>
        </Pressable>}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
