import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Field } from "@/components/AccountFields";
import { createAccount, passwordStrength, phoneDigits, validPhone } from "@/lib/account";
import { useCloud } from "@/lib/cloud";
import { glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { finishOnboarding, useOnboarding } from "@/lib/onboarding";
import { unlockCloud } from "@/lib/passcode";
import { space, useAppColorScheme } from "@/lib/theme";

const strengthText = ["", "Fraca", "Razoável", "Boa", "Forte"];
const strengthColor = ["#d4d4d8", "#d64545", "#f0a020", "#3aa76d", "#17915a"];

/** 923456789 shown as 923 456 789. */
const grouped = (digits: string) => digits.replace(/(\d{3})(?=\d)/g, "$1 ").trim();

/** Creates the Omnia account on the server (phone number + password) and signs in. */
export default function CriarContaScreen() {
  const insets = useSafeAreaInsets();
  const c = useSurface();
  const dark = useAppColorScheme() === "dark";
  const { myId } = useCloud();
  const onboarding = useOnboarding();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(false);
  const [failure, setFailure] = useState("");

  const blue = dark ? "#74b0ff" : "#1d6fe0";
  const onBlue = dark ? "#0d0d0d" : "#ffffff";
  const strength = passwordStrength(password);

  const errors = {
    name: name.trim().length < 2 ? "Escreve o teu nome." : "",
    phone: validPhone(phone) ? "" : "O número tem 9 algarismos e começa por 9.",
    password: password.length < 6 ? "A senha precisa de pelo menos 6 caracteres." : "",
    again: again !== password ? "As senhas não são iguais." : "",
  };
  const valid = !errors.name && !errors.phone && !errors.password && !errors.again && agreed;
  const show = (message: string) => (touched ? message : "");

  const back = () => (router.canGoBack() ? router.back() : router.replace("/perfil"));
  // Coming from the welcome steps, finishing the account also finishes them.
  const done = () => {
    if (onboarding.done) return back();
    finishOnboarding();
    router.replace("/");
  };

  const submit = async () => {
    setTouched(true);
    if (!valid || busy) return;
    setBusy(true);
    setFailure("");
    try {
      await createAccount(name, phone, password);
      setCreated(true);
    } catch (e) {
      setFailure(e instanceof Error ? e.message : "Não foi possível criar a conta. Tenta de novo.");
    } finally {
      setBusy(false);
    }
  };

  const button = (label: string, onPress: () => void, options: { disabled?: boolean; quiet?: boolean } = {}) => (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(options.disabled) }}
      onPress={() => {
        tick();
        onPress();
      }}
      style={{ minHeight: 56, borderRadius: 28, backgroundColor: options.quiet ? c.card : blue, alignItems: "center", justifyContent: "center", marginTop: space.inset, opacity: options.disabled ? 0.5 : 1 }}
    >
      <Text style={{ fontSize: 16, fontWeight: "700", color: options.quiet ? c.text : onBlue }}>{label}</Text>
    </Pressable>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.page }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + space.stack, paddingBottom: insets.bottom + space.group, paddingHorizontal: space.margin }}
      >
        {!created ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Voltar" onPress={back} hitSlop={12} style={{ alignSelf: "flex-start", minHeight: 44, justifyContent: "center" }}>
            <SymbolView name={glyph("chevron.left", "arrow_back")} size={26} tintColor={c.text} />
          </Pressable>
        ) : null}

        {created ? (
          <View style={{ flex: 1, justifyContent: "center" }}>
            <View style={{ alignItems: "center" }}>
              <SymbolView name={glyph("checkmark.circle.fill", "check_circle")} size={88} tintColor="#17915a" />
              <Text accessibilityRole="header" style={{ fontSize: 28, fontWeight: "700", color: c.text, marginTop: space.margin }}>Conta criada</Text>
              <Text style={{ fontSize: 15, color: c.muted, textAlign: "center", marginTop: space.stack }}>Bem-vindo à Omnia, {name.trim()}.</Text>
            </View>
            <View style={{ backgroundColor: c.card, borderRadius: 22, padding: space.inset, marginTop: space.group, alignItems: "center" }}>
              <Text style={{ fontSize: 13, color: c.muted }}>A tua Omnia ID</Text>
              <Text selectable style={{ fontSize: 26, fontWeight: "700", letterSpacing: 1, color: c.text, marginTop: 4 }}>{myId}</Text>
              <Text style={{ fontSize: 13, color: c.muted, textAlign: "center", marginTop: space.stack }}>Entras com o teu número de telefone e a senha. Dá esta ID a quem te quiser enviar ficheiros.</Text>
            </View>
            {button("Criar o código da nuvem", async () => void (await unlockCloud("Cria o código que protege a tua nuvem.")))}
            {button("Concluir", done, { quiet: true })}
          </View>
        ) : (
          <View>
            <Text accessibilityRole="header" style={{ fontSize: 30, fontWeight: "700", color: c.text, marginTop: space.inset }}>Criar conta Omnia</Text>
            <Text style={{ fontSize: 15, color: c.muted, marginTop: space.stack }}>Com a conta tens 500 MB grátis na nuvem e a tua Omnia ID para partilhar ficheiros. Entras com o número de telefone.</Text>

            <Field label="Nome" value={name} onChangeText={setName} placeholder="O teu nome" autoComplete="name" autoCapitalize="words" error={show(errors.name)} />
            <Field
              label="Número de telefone"
              prefix="+244"
              value={grouped(phoneDigits(phone))}
              onChangeText={(t) => setPhone(phoneDigits(t).slice(0, 9))}
              placeholder="9XX XXX XXX"
              keyboardType="phone-pad"
              autoComplete="tel"
              error={show(errors.phone)}
            />
            <Field label="Senha" secret value={password} onChangeText={setPassword} placeholder="Mínimo 6 caracteres" autoComplete="new-password" error={show(errors.password)} />
            {password ? (
              <View style={{ marginTop: space.stack }}>
                <View style={{ flexDirection: "row", gap: 6 }}>
                  {[1, 2, 3, 4].map((n) => (
                    <View key={n} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: n <= strength ? strengthColor[strength] : c.search }} />
                  ))}
                </View>
                <Text style={{ fontSize: 13, color: c.muted, marginTop: 6 }}>Senha {strengthText[strength].toLowerCase()}. Letras grandes e pequenas, números e símbolos ajudam.</Text>
              </View>
            ) : null}
            <Field label="Repetir a senha" secret value={again} onChangeText={setAgain} placeholder="Escreve a senha outra vez" autoComplete="new-password" error={show(errors.again)} />

            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: agreed }}
              onPress={() => {
                tick();
                setAgreed(!agreed);
              }}
              style={{ flexDirection: "row", alignItems: "center", gap: space.item, marginTop: space.inset, minHeight: 44 }}
            >
              <SymbolView name={agreed ? glyph("checkmark.square.fill", "check_box") : glyph("square", "check_box_outline_blank")} size={26} tintColor={agreed ? blue : c.muted} />
              <Text style={{ flex: 1, fontSize: 14, color: c.text }}>
                Aceito a{" "}
                <Text onPress={() => router.push("/politica")} style={{ color: blue, fontWeight: "600" }}>
                  política de privacidade
                </Text>
                .
              </Text>
            </Pressable>
            {touched && !agreed ? <Text style={{ fontSize: 13, color: "#d64545", marginTop: 2 }}>Aceita a política para criares a conta.</Text> : null}

            {failure ? (
              <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, color: "#d64545", marginTop: space.inset }}>{failure}</Text>
            ) : null}
            {button(busy ? "A criar…" : "Criar conta", submit, { disabled: busy })}
            <Pressable accessibilityRole="button" onPress={() => router.replace("/entrar")} style={{ alignItems: "center", minHeight: 48, justifyContent: "center", marginTop: space.stack }}>
              <Text style={{ fontSize: 15, color: c.muted }}>
                Já tens conta? <Text style={{ color: blue, fontWeight: "700" }}>Entrar</Text>
              </Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
