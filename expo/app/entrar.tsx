import { Redirect, router, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Field } from "@/components/AccountFields";
import { lockedFor, signIn, validPhone } from "@/lib/account";
import { useCloud } from "@/lib/cloud";
import { glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { serif } from "@/lib/fonts";
import { useOnboarding } from "@/lib/onboarding";
import { space } from "@/lib/theme";

/** Signs in with the password. The number was already typed and confirmed on the number page. */
export default function EntrarScreen() {
  const insets = useSafeAreaInsets();
  const c = useSurface();
  const { myId } = useCloud();
  const onboarding = useOnboarding();
  // The number comes from the number page, or from the list of accounts of this phone.
  const { phone } = useLocalSearchParams<{ phone?: string; fixed?: string }>();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const blue = "#4b5be0";
  // The number always comes from the number page, which asked the server about it first.
  if (!validPhone(phone ?? "")) return <Redirect href={onboarding.done ? "/numero" : "/boas-vindas"} />;

  const onBlue = "#ffffff";
  const back = () => (router.canGoBack() ? router.back() : router.replace(onboarding.done ? "/numero" : "/boas-vindas"));

  const submit = async () => {
    if (busy) return;
    if (!password) return setError("Escreve a tua senha.");
    setBusy(true);
    setError("");
    try {
      const answer = await signIn(phone ?? "", password, myId);
      if (answer === "ok") {
        // In the first opening the access to the files comes next; otherwise back to where the person was.
        if (!onboarding.done) return router.replace("/permissao");
        // Back to where the person was, past the number page and this one.
        return router.canGoBack() ? router.dismissAll() : router.replace("/");
      }
      setError(
        answer === "unknown" || answer === "unknown-id"
          ? "Volta atrás e escreve o número outra vez."
          : answer === "locked"
            ? `Demasiadas tentativas. Tenta de novo daqui a ${lockedFor("password")} segundos.`
            : answer === "offline"
              ? "Não foi possível ligar ao Starbook. Verifica a internet e tenta de novo."
              : "A senha não está certa.",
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

        <Text accessibilityRole="header" style={{ fontFamily: serif, fontSize: 34, color: c.text, marginTop: space.inset }}>Bem-vindo de volta</Text>
        <Text style={{ fontSize: 16, color: c.muted, marginTop: space.stack }}>Já tens conta com este número. Escreve a senha para entrares.</Text>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: c.card, borderRadius: 16, paddingHorizontal: space.inset, minHeight: 58, marginTop: space.margin }}>
          <Text style={{ fontSize: 18, fontWeight: "700", color: c.text }}>+244 {(phone ?? "").replace(/(\d{3})(?=\d)/g, "$1 ").trim()}</Text>
          <Pressable accessibilityRole="button" onPress={back} hitSlop={10}>
            <Text style={{ fontSize: 15, fontWeight: "600", color: blue }}>Mudar</Text>
          </Pressable>
        </View>
        <Field label="Senha" secret value={password} onChangeText={setPassword} placeholder="A tua senha" autoComplete="current-password" autoFocus onSubmitEditing={submit} />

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

      </ScrollView>
    </KeyboardAvoidingView>
  );
}
