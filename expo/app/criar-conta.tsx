import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, type TextInputProps, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { finishOnboarding, useOnboarding } from "@/lib/onboarding";
import { space, useAppColorScheme } from "@/lib/theme";

function Field({ label, ...props }: TextInputProps & { label: string }) {
  const c = useSurface();
  return (
    <View style={{ marginTop: space.inset }}>
      <Text style={{ fontSize: 14, fontWeight: "600", color: c.text, marginBottom: space.stack }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.muted}
        style={{ minHeight: 54, borderRadius: 16, paddingHorizontal: space.inset, fontSize: 16, color: c.text, backgroundColor: c.card }}
        {...props}
      />
    </View>
  );
}

/** Interface only: no account is sent or stored anywhere yet. */
export default function CriarContaScreen() {
  const insets = useSafeAreaInsets();
  const c = useSurface();
  const dark = useAppColorScheme() === "dark";
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [created, setCreated] = useState(false);
  const onboarding = useOnboarding();

  const valid = name.trim().length > 1 && phone.replace(/\D/g, "").length >= 9 && password.length >= 6;
  const blue = dark ? "#74b0ff" : "#1d6fe0";
  const onBlue = dark ? "#0d0d0d" : "#ffffff";
  const back = () => (router.canGoBack() ? router.back() : router.replace("/perfil"));

  // Coming from the welcome steps, finishing the account also finishes them.
  const done = () => {
    if (onboarding.done) return back();
    finishOnboarding();
    router.replace("/");
  };

  const button = (label: string, onPress: () => void, disabled = false) => (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => {
        tick();
        onPress();
      }}
      style={{ minHeight: 56, borderRadius: 28, backgroundColor: blue, alignItems: "center", justifyContent: "center", marginTop: space.group, opacity: disabled ? 0.4 : 1 }}
    >
      <Text style={{ fontSize: 16, fontWeight: "700", color: onBlue }}>{label}</Text>
    </Pressable>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.page }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + space.stack, paddingBottom: insets.bottom + space.group, paddingHorizontal: space.margin }}
      >
        <Pressable accessibilityRole="button" accessibilityLabel="Voltar" onPress={back} hitSlop={12} style={{ alignSelf: "flex-start", minHeight: 44, justifyContent: "center" }}>
          <SymbolView name={glyph("chevron.left", "arrow_back")} size={26} tintColor={c.text} />
        </Pressable>

        {created ? (
          <View style={{ flex: 1, justifyContent: "center" }}>
            <View style={{ alignItems: "center" }}>
              <SymbolView name={glyph("checkmark.circle.fill", "check_circle")} size={88} tintColor="#17915a" />
              <Text accessibilityRole="header" style={{ fontSize: 28, fontWeight: "700", color: c.text, marginTop: space.margin }}>Conta criada</Text>
              <Text style={{ fontSize: 15, color: c.muted, textAlign: "center", marginTop: space.stack }}>Bem-vindo à Omnia, {name.trim()}.</Text>
            </View>
            {button("Concluir", done)}
          </View>
        ) : (
          <View>
            <Text accessibilityRole="header" style={{ fontSize: 30, fontWeight: "700", color: c.text, marginTop: space.inset }}>Criar conta Omnia</Text>
            <Text style={{ fontSize: 15, color: c.muted, marginTop: space.stack, marginBottom: space.stack }}>Preenche os teus dados para começar.</Text>
            <Field label="Nome" value={name} onChangeText={setName} placeholder="O teu nome" autoComplete="name" autoCapitalize="words" />
            <Field label="Número de telefone" value={phone} onChangeText={setPhone} placeholder="9XX XXX XXX" keyboardType="phone-pad" autoComplete="tel" />
            <Field label="Senha" value={password} onChangeText={setPassword} placeholder="Mínimo 6 caracteres" secureTextEntry autoComplete="new-password" autoCapitalize="none" />
            {button("Criar conta", () => setCreated(true), !valid)}
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
