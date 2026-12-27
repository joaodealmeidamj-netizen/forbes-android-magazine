import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, Share, Text, View } from "react-native";
import Animated, { FadeInLeft, FadeInRight, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Field } from "@/components/AccountFields";
import { createAccount, passwordStrength, phoneDigits, validPhone } from "@/lib/account";
import { birthText, checkBirth, MIN_AGE } from "@/lib/birth";
import { useCloud } from "@/lib/cloud";
import { glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { pickAvatar, removeAvatar, setAvatarFromFile, useAvatar } from "@/lib/avatar";
import { serif } from "@/lib/fonts";
import { useOnboarding } from "@/lib/onboarding";
import { space } from "@/lib/theme";

const strengthText = ["", "Fraca", "Razoável", "Boa", "Forte"];
const strengthColor = ["#d4d4d8", "#d64545", "#f0a020", "#3aa76d", "#17915a"];
const genders = ["Feminino", "Masculino", "Prefiro não dizer"];

const STEPS = 6;
const PHONE_STEP = 3;
const reduce = ReduceMotion.System;

/** What each question says. After the name, it speaks to the person by it. */
function question(step: number, first: string): { title: string; hint: string } {
  const name = first.trim();
  switch (step) {
    case 0:
      return { title: "Como te chamas?", hint: "Usa o nome pelo qual as pessoas te conhecem." };
    case 1:
      return { title: name ? `${name}, quando nasceste?` : "Quando nasceste?", hint: "Não aparece no teu perfil. Serve para o Starbook ser segura para a tua idade." };
    case 2:
      return { title: "Como te identificas?", hint: "Podes avançar sem escolher." };
    case 3:
      return { title: "Qual é o teu número?", hint: "É com ele e com a tua senha que entras no Starbook." };
    case 4:
      return { title: "Cria uma senha", hint: "Só tu a sabes. Com pelo menos 6 caracteres já podes avançar." };
    default:
      return { title: name ? `${name}, está tudo certo?` : "Está tudo certo?", hint: "" };
  }
}

/** 923456789 shown as 923 456 789. */
const grouped = (digits: string) => digits.replace(/(\d{3})(?=\d)/g, "$1 ").trim();
const digitsOnly = (text: string, max: number) => text.replace(/\D/g, "").slice(0, max);

/** Creates the Starbook account on the server, one question at a time, and signs in. */
export default function CriarContaScreen() {
  const insets = useSafeAreaInsets();
  const c = useSurface();
  const { myId } = useCloud();
  const onboarding = useOnboarding();
  const params = useLocalSearchParams<{ phone?: string; fixed?: string }>();
  const [step, setStep] = useState(0);
  const [forward, setForward] = useState(true);
  const progress = useSharedValue(1 / (params.fixed === "1" ? STEPS - 1 : STEPS));
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [day, setDay] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [gender, setGender] = useState("");
  // From the first page the number is already confirmed (and has no account), so its question is skipped.
  const [phone, setPhone] = useState(params.phone ? phoneDigits(params.phone) : "");
  const phoneKnown = params.fixed === "1" && validPhone(params.phone ?? "");
  const total = phoneKnown ? STEPS - 1 : STEPS;
  const after = (n: number) => (phoneKnown && n + 1 === PHONE_STEP ? n + 2 : n + 1);
  const before = (n: number) => (phoneKnown && n - 1 === PHONE_STEP ? n - 2 : n - 1);
  const position = (n: number) => (phoneKnown && n > PHONE_STEP ? n - 1 : n);
  const [password, setPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(false);

  const blue = "#4b5be0";
  const onBlue = "#ffffff";
  const photo = useAvatar();
  const strength = passwordStrength(password);
  const rules = [
    { ok: password.length >= 8, text: "8 ou mais caracteres" },
    { ok: /[a-z]/.test(password) && /[A-Z]/.test(password), text: "Letras grandes e pequenas" },
    { ok: /\d/.test(password), text: "Um número" },
    { ok: /[^A-Za-z0-9]/.test(password), text: "Um símbolo" },
  ];
  const fullName = `${first.trim()} ${last.trim()}`;
  const born = checkBirth(day, month, year);
  const q = question(step, first);
  const bar = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));
  useEffect(() => {
    progress.value = withTiming((position(step) + 1) / total, { duration: 260 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, progress, total]);
  const go = (to: number) => {
    setForward(to > step);
    setStep(to);
  };

  const back = () => (router.canGoBack() ? router.back() : router.replace(onboarding.done ? "/perfil" : "/boas-vindas"));
  // Coming from the welcome steps, the next one is the access to the files; from Perfil, back to Perfil.
  const done = () => {
    if (onboarding.done) return back();
    router.replace("/permissao");
  };

  const previous = () => {
    setProblem("");
    if (step === 0) return back();
    go(before(step));
  };

  // The phone's back button goes one question back, not out of the whole sign-up.
  useEffect(() => {
    if (created) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (busy) return true;
      if (step === 0) return false;
      setProblem("");
      setForward(false);
      setStep(before(step));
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
      // The photo chosen while writing the name also goes to the server now that there is an account.
      if (photo) await setAvatarFromFile(photo).catch(() => {});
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
    if (step < STEPS - 1) go(after(step));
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

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.page }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + space.stack, paddingBottom: insets.bottom + space.group, paddingHorizontal: space.margin }}>
        {created ? (
          <View style={{ flex: 1, justifyContent: "center" }}>
            <Text accessibilityRole="header" style={{ fontFamily: serif, fontSize: 34, color: c.text }}>Bem-vindo, {first.trim()}.</Text>
            <Text style={{ fontSize: 16, color: c.muted, marginTop: space.stack }}>A tua conta está criada. Esta é a tua Starbook ID.</Text>

            {/* The one thing to remember: the person's own card, with the symbol, the name and the ID. */}
            <Animated.View entering={ZoomIn.duration(420).reduceMotion(reduce)} style={{ backgroundColor: "#3b3fe0", borderRadius: 26, padding: space.margin, marginTop: space.group, minHeight: 210, justifyContent: "space-between" }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <Image source={require("../assets/omnia-symbol.png")} contentFit="contain" tintColor="#ffffff" style={{ width: 40, height: 43 }} />
                <Text style={{ fontSize: 15, fontWeight: "600", color: "#ffffffcc" }}>Starbook ID</Text>
              </View>
              <View>
                <Text selectable style={{ fontSize: 34, fontWeight: "700", letterSpacing: 2, color: "#ffffff" }}>{myId}</Text>
                <Text numberOfLines={1} style={{ fontSize: 16, color: "#ffffffcc", marginTop: 6 }}>{fullName}</Text>
              </View>
            </Animated.View>

            <Text style={{ fontSize: 14, color: c.muted, marginTop: space.inset }}>Entras com o teu número e a senha. Dá a ID a quem te quiser enviar ficheiros.</Text>
            {button("Partilhar a minha ID", () => void Share.share({ message: `A minha Starbook ID é ${myId}. Envia-me ficheiros pelo Starbook.` }).catch(() => {}), { quiet: true })}
            {button(onboarding.done ? "Entrar no Starbook" : "Continuar", done)}
          </View>
        ) : (
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.item }}>
              <Pressable accessibilityRole="button" accessibilityLabel={step === 0 ? "Voltar" : "Pergunta anterior"} onPress={previous} hitSlop={12} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", marginLeft: -8 }}>
                <SymbolView name={glyph("chevron.left", "arrow_back")} size={26} tintColor={c.text} />
              </Pressable>
              <View accessibilityRole="progressbar" accessibilityLabel={`Pergunta ${position(step) + 1} de ${total}`} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: c.search, overflow: "hidden" }}>
                <Animated.View style={[{ height: 4, borderRadius: 2, backgroundColor: blue }, bar]} />
              </View>
            </View>

            <Animated.View key={step} entering={(forward ? FadeInRight : FadeInLeft).duration(220).reduceMotion(reduce)}>
            <Text accessibilityRole="header" style={{ fontFamily: serif, fontSize: 32, lineHeight: 38, color: c.text, marginTop: space.group }}>{q.title}</Text>
            {q.hint ? <Text style={{ fontSize: 16, color: c.muted, marginTop: space.stack }}>{q.hint}</Text> : null}

            {step === 0 ? (
              <View>
                <View style={{ alignItems: "center", marginTop: space.margin }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={photo ? "Mudar a fotografia de perfil" : "Escolher fotografia de perfil"}
                    onPress={() => {
                      tick();
                      void pickAvatar().catch(() => setProblem("Não foi possível escolher a fotografia. Tenta outra."));
                    }}
                    style={{ width: 112, height: 112, borderRadius: 56, backgroundColor: c.card, alignItems: "center", justifyContent: "center", overflow: "visible", borderWidth: photo ? 0 : 2, borderStyle: "dashed", borderColor: c.search }}
                  >
                    {photo ? <Image source={{ uri: photo }} contentFit="cover" style={{ width: 112, height: 112, borderRadius: 56 }} /> : <SymbolView name={glyph("person", "person")} size={48} tintColor={c.muted} />}
                    <View style={{ position: "absolute", right: -2, bottom: -2, width: 36, height: 36, borderRadius: 18, backgroundColor: blue, alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: c.page }}>
                      <SymbolView name={glyph("camera.fill", "photo_camera")} size={16} tintColor="#ffffff" />
                    </View>
                  </Pressable>
                  <Pressable accessibilityRole="button" disabled={!photo} onPress={() => void removeAvatar()} hitSlop={8} style={{ minHeight: 32, justifyContent: "center" }}>
                    <Text style={{ fontSize: 13, color: c.muted }}>{photo ? "Tirar a fotografia" : "Fotografia de perfil (opcional)"}</Text>
                  </Pressable>
                </View>
                <Field label="Nome" value={first} onChangeText={(t) => { setFirst(t); setProblem(""); }} placeholder="Nome" autoComplete="name-given" autoCapitalize="words" returnKeyType="next" />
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
                <Text style={{ fontSize: 13, color: c.muted, marginTop: space.inset }}>Porquê? O Starbook só é para quem tem {MIN_AGE} anos ou mais, e a idade ajuda a proteger a tua conta.</Text>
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
                <View style={{ marginTop: space.inset, gap: 10 }}>
                  <View style={{ flexDirection: "row", gap: 6 }}>
                    {[1, 2, 3, 4].map((n) => (
                      <View key={n} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: password && n <= strength ? strengthColor[strength] : c.search }} />
                    ))}
                  </View>
                  <Text style={{ fontSize: 14, fontWeight: "600", color: password ? c.text : c.muted }}>{password ? `Senha ${strengthText[strength].toLowerCase()}` : "Escreve a tua senha"}</Text>
                  {rules.map((r) => (
                    <View key={r.text} style={{ flexDirection: "row", alignItems: "center", gap: space.item }}>
                      <SymbolView name={r.ok ? glyph("checkmark.circle.fill", "check_circle") : glyph("circle", "radio_button_unchecked")} size={20} tintColor={r.ok ? "#17915a" : c.muted} />
                      <Text style={{ fontSize: 14, color: r.ok ? c.text : c.muted }}>{r.text}</Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {step === 5 ? (
              <View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: space.inset, backgroundColor: c.card, borderRadius: 22, padding: space.inset, marginTop: space.inset }}>
                  <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: blue, alignItems: "center", justifyContent: "center" }}>
                    <Text style={{ fontSize: 26, fontWeight: "700", color: onBlue }}>{first.trim().charAt(0).toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={{ fontSize: 20, fontWeight: "700", color: c.text }}>{fullName}</Text>
                    <Text numberOfLines={1} style={{ fontSize: 15, color: c.muted, marginTop: 2 }}>+244 {grouped(phoneDigits(phone))}</Text>
                    <Text numberOfLines={1} style={{ fontSize: 15, color: c.muted }}>{born.age === null ? "" : `${born.age} anos`}</Text>
                  </View>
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

            </Animated.View>

            <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, color: "#d64545", marginTop: space.inset, minHeight: 20 }}>{problem}</Text>
            <View style={{ flex: 1 }} />
            {button(busy ? "A criar…" : step === STEPS - 1 ? "Criar conta" : step === 2 && !gender ? "Saltar" : "Seguinte", next, { disabled: busy })}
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
