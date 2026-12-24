import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Field } from "@/components/AccountFields";
import { createAccount, passwordStrength, phoneDigits, validPhone } from "@/lib/account";
import { birthText, checkBirth, MIN_AGE } from "@/lib/birth";
import { useCloud } from "@/lib/cloud";
import { glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { finishOnboarding, useOnboarding } from "@/lib/onboarding";
import { unlockCloud } from "@/lib/passcode";
import { space, useAppColorScheme } from "@/lib/theme";

const strengthText = ["", "Fraca", "Razoável", "Boa", "Forte"];
const strengthColor = ["#d4d4d8", "#d64545", "#f0a020", "#3aa76d", "#17915a"];
const genders = ["Feminino", "Masculino", "Prefiro não dizer"];

/** The steps, in the order they are asked. */
const steps = [
  { title: "Qual é o teu nome?", hint: "Usa o nome pelo qual as pessoas te conhecem." },
  { title: "Qual é a tua data de nascimento?", hint: "Pedimos para a Omnia ser segura para a tua idade. Não aparece no teu perfil." },
  { title: "Qual é o teu género?", hint: "Opcional. Podes passar este passo." },
  { title: "Qual é o teu número de telefone?", hint: "Entras na Omnia com este número e a tua senha." },
  { title: "Cria uma senha", hint: "Mistura letras grandes e pequenas, números e símbolos." },
  { title: "Confirma e cria a conta", hint: "" },
] as const;

/** 923456789 shown as 923 456 789. */
const grouped = (digits: string) => digits.replace(/(\d{3})(?=\d)/g, "$1 ").trim();
const digitsOnly = (text: string, max: number) => text.replace(/\D/g, "").slice(0, max);

/** Creates the Omnia account on the server, one question at a time, and signs in. */
export default function CriarContaScreen() {
  const insets = useSafeAreaInsets();
  const c = useSurface();
  const dark = useAppColorScheme() === "dark";
  const { myId } = useCloud();
  const onboarding = useOnboarding();
  const [step, setStep] = useState(0);
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [day, setDay] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [gender, setGender] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(false);

  const blue = dark ? "#74b0ff" : "#1d6fe0";
  const onBlue = dark ? "#0d0d0d" : "#ffffff";
  const strength = passwordStrength(password);
  const fullName = `${first.trim()} ${last.trim()}`;
  const born = checkBirth(day, month, year);

  const back = () => (router.canGoBack() ? router.back() : router.replace("/perfil"));
  // Coming from the welcome steps, finishing the account also finishes them.
  const done = () => {
    if (onboarding.done) return back();
    finishOnboarding();
    router.replace("/");
  };

  const previous = () => {
    setProblem("");
    if (step === 0) return back();
    setStep(step - 1);
  };

  // The phone's back button goes one question back, not out of the whole sign-up.
  useEffect(() => {
    if (created) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (busy) return true;
      if (step === 0) return false;
      setProblem("");
      setStep(step - 1);
      return true;
    });
    return () => sub.remove();
  }, [step, busy, created]);

  /** What is wrong with the current step, in plain words; empty when it can go on. */
  const mistake = (): string => {
    if (step === 0) {
      if (first.trim().length < 2) return "Escreve o teu nome.";
      if (last.trim().length < 2) return "Escreve o teu apelido.";
      if (/\d/.test(first + last)) return "O nome não pode ter números.";
    }
    if (step === 1) return born.error;
    if (step === 3 && !validPhone(phone)) return "O número tem 9 algarismos e começa por 9.";
    if (step === 4 && password.length < 6) return "A senha precisa de pelo menos 6 caracteres.";
    if (step === 5 && !agreed) return "Aceita a política para criares a conta.";
    return "";
  };

  const submit = async () => {
    setBusy(true);
    try {
      await createAccount(fullName, phone, password, { birthDate: birthText(Number(day), Number(month), Number(year)), ...(gender && gender !== genders[2] ? { gender } : {}) });
      setCreated(true);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Não foi possível criar a conta. Tenta de novo.");
    } finally {
      setBusy(false);
    }
  };

  const next = () => {
    if (busy) return;
    const wrong = mistake();
    setProblem(wrong);
    if (wrong) return;
    if (step < steps.length - 1) setStep(step + 1);
    else void submit();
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

  const line = (label: string, value: string) => (
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: space.inset, minHeight: 32, alignItems: "center" }}>
      <Text style={{ fontSize: 14, color: c.muted }}>{label}</Text>
      <Text numberOfLines={1} style={{ flex: 1, textAlign: "right", fontSize: 15, fontWeight: "600", color: c.text }}>{value}</Text>
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.page }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + space.stack, paddingBottom: insets.bottom + space.group, paddingHorizontal: space.margin }}>
        {created ? (
          <View style={{ flex: 1, justifyContent: "center" }}>
            <View style={{ alignItems: "center" }}>
              <SymbolView name={glyph("checkmark.circle.fill", "check_circle")} size={88} tintColor="#17915a" />
              <Text accessibilityRole="header" style={{ fontSize: 28, fontWeight: "700", color: c.text, marginTop: space.margin }}>Conta criada</Text>
              <Text style={{ fontSize: 15, color: c.muted, textAlign: "center", marginTop: space.stack }}>Bem-vindo à Omnia, {first.trim()}.</Text>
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
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.item }}>
              <Pressable accessibilityRole="button" accessibilityLabel={step === 0 ? "Voltar" : "Pergunta anterior"} onPress={previous} hitSlop={12} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", marginLeft: -8 }}>
                <SymbolView name={glyph("chevron.left", "arrow_back")} size={26} tintColor={c.text} />
              </Pressable>
              <View accessibilityRole="progressbar" accessibilityLabel={`Passo ${step + 1} de ${steps.length}`} style={{ flex: 1, flexDirection: "row", gap: 4 }}>
                {steps.map((s, i) => (
                  <View key={s.title} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= step ? blue : c.search }} />
                ))}
              </View>
              <Text style={{ minWidth: 30, textAlign: "right", fontSize: 13, color: c.muted }}>{step + 1}/{steps.length}</Text>
            </View>

            <Text accessibilityRole="header" style={{ fontSize: 28, fontWeight: "700", color: c.text, marginTop: space.group }}>{steps[step].title}</Text>
            {steps[step].hint ? <Text style={{ fontSize: 15, color: c.muted, marginTop: space.stack }}>{steps[step].hint}</Text> : null}

            {step === 0 ? (
              <View>
                <Field label="Nome" value={first} onChangeText={(t) => { setFirst(t); setProblem(""); }} placeholder="Nome" autoComplete="name-given" autoCapitalize="words" autoFocus returnKeyType="next" />
                <Field label="Apelido" value={last} onChangeText={(t) => { setLast(t); setProblem(""); }} placeholder="Apelido" autoComplete="name-family" autoCapitalize="words" returnKeyType="next" onSubmitEditing={next} />
              </View>
            ) : null}

            {step === 1 ? (
              <View>
                <View style={{ flexDirection: "row", gap: space.item }}>
                  <View style={{ flex: 1 }}><Field label="Dia" value={day} onChangeText={(t) => { setDay(digitsOnly(t, 2)); setProblem(""); }} placeholder="DD" keyboardType="number-pad" autoFocus /></View>
                  <View style={{ flex: 1 }}><Field label="Mês" value={month} onChangeText={(t) => { setMonth(digitsOnly(t, 2)); setProblem(""); }} placeholder="MM" keyboardType="number-pad" /></View>
                  <View style={{ flex: 1.3 }}><Field label="Ano" value={year} onChangeText={(t) => { setYear(digitsOnly(t, 4)); setProblem(""); }} placeholder="AAAA" keyboardType="number-pad" onSubmitEditing={next} /></View>
                </View>
                {born.age !== null && !born.error ? (
                  <Text accessibilityLiveRegion="polite" style={{ fontSize: 16, fontWeight: "600", color: c.text, marginTop: space.inset }}>Tens {born.age} {born.age === 1 ? "ano" : "anos"}.</Text>
                ) : null}
                <Text style={{ fontSize: 13, color: c.muted, marginTop: space.inset }}>Porquê? A Omnia só é para quem tem {MIN_AGE} anos ou mais, e a idade ajuda a proteger a tua conta.</Text>
              </View>
            ) : null}

            {step === 2 ? (
              <View style={{ marginTop: space.inset, gap: space.item }}>
                {genders.map((g) => {
                  const on = gender === g;
                  return (
                    <Pressable
                      key={g}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                      onPress={() => {
                        tick();
                        setGender(on ? "" : g);
                      }}
                      style={{ flexDirection: "row", alignItems: "center", gap: space.inset, minHeight: 56, borderRadius: 16, paddingHorizontal: space.inset, backgroundColor: c.card, borderWidth: on ? 1.5 : 0, borderColor: blue }}
                    >
                      <Text style={{ flex: 1, fontSize: 16, color: c.text }}>{g}</Text>
                      <SymbolView name={on ? glyph("largecircle.fill.circle", "radio_button_checked") : glyph("circle", "radio_button_unchecked")} size={24} tintColor={on ? blue : c.muted} />
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            {step === 3 ? (
              <Field
                label="Número de telefone"
                prefix="+244"
                value={grouped(phoneDigits(phone))}
                onChangeText={(t) => { setPhone(phoneDigits(t).slice(0, 9)); setProblem(""); }}
                placeholder="9XX XXX XXX"
                keyboardType="phone-pad"
                autoComplete="tel"
                autoFocus
                onSubmitEditing={next}
              />
            ) : null}

            {step === 4 ? (
              <View>
                <Field label="Senha" secret value={password} onChangeText={(t) => { setPassword(t); setProblem(""); }} placeholder="Mínimo 6 caracteres" autoComplete="new-password" autoFocus onSubmitEditing={next} />
                {password ? (
                  <View style={{ marginTop: space.stack }}>
                    <View style={{ flexDirection: "row", gap: 6 }}>
                      {[1, 2, 3, 4].map((n) => (
                        <View key={n} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: n <= strength ? strengthColor[strength] : c.search }} />
                      ))}
                    </View>
                    <Text style={{ fontSize: 13, color: c.muted, marginTop: 6 }}>Senha {strengthText[strength].toLowerCase()}.</Text>
                  </View>
                ) : null}
              </View>
            ) : null}

            {step === 5 ? (
              <View>
                <View style={{ backgroundColor: c.card, borderRadius: 22, paddingHorizontal: space.inset, paddingVertical: space.item, marginTop: space.inset }}>
                  {line("Nome", fullName)}
                  {line("Idade", born.age === null ? "" : `${born.age} anos`)}
                  {line("Telefone", `+244 ${grouped(phoneDigits(phone))}`)}
                </View>
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: agreed }}
                  onPress={() => {
                    tick();
                    setAgreed(!agreed);
                    setProblem("");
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
              </View>
            ) : null}

            <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, color: "#d64545", marginTop: space.inset, minHeight: 20 }}>{problem}</Text>
            <View style={{ flex: 1 }} />
            {button(busy ? "A criar…" : step === steps.length - 1 ? "Criar conta" : "Seguinte", next, { disabled: busy })}
            {step === 0 ? (
              <Pressable accessibilityRole="button" onPress={() => router.replace("/entrar")} style={{ alignItems: "center", minHeight: 48, justifyContent: "center", marginTop: space.stack }}>
                <Text style={{ fontSize: 15, color: c.muted }}>
                  Já tens conta? <Text style={{ color: blue, fontWeight: "700" }}>Entrar</Text>
                </Text>
              </Pressable>
            ) : null}
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
