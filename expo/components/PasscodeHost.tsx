import { SymbolView } from "expo-symbols";
import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { accountExists, checkCloudCode, checkPassword, CODE_LENGTH, lockedFor, setCloudCode, triesLeft } from "@/lib/account";
import { biometricAvailable, confirmWithBiometric } from "@/lib/biometric";
import { glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { usePasscodeRequest } from "@/lib/passcode";
import { space, useAppColorScheme } from "@/lib/theme";

type Step = "ask" | "create" | "repeat" | "forgot";

const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

/** The cloud code screen: a keypad over the whole app, shown whenever something is saved to the cloud. */
export function PasscodeHost() {
  const request = usePasscodeRequest();
  const c = useSurface();
  const dark = useAppColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const blue = dark ? "#74b0ff" : "#1d6fe0";
  const onBlue = dark ? "#0d0d0d" : "#ffffff";

  const [step, setStep] = useState<Step>("ask");
  const [digits, setDigits] = useState("");
  const [first, setFirst] = useState("");
  const [message, setMessage] = useState("");
  const [password, setPassword] = useState("");
  const [wait, setWait] = useState(0);
  const [finger, setFinger] = useState(false);
  const busy = useRef(false);

  // A new request starts clean.
  useEffect(() => {
    if (!request) return;
    setStep(request.startCreating ? "create" : "ask");
    setDigits("");
    setFirst("");
    setMessage("");
    setPassword("");
    busy.current = false;
    setWait(lockedFor("code"));
    setFinger(false);
    // With a code already made, the fingerprint is offered at once; the keypad stays there if it is refused.
    if (request.startCreating) return;
    let open = true;
    void biometricAvailable().then(async (ok) => {
      if (!open || !ok) return;
      setFinger(true);
      if (await confirmWithBiometric(request.reason)) if (open) request.resolve(true);
    });
    return () => {
      open = false;
    };
  }, [request]);

  // The wait after too many wrong tries counts down on screen.
  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => {
      const left = lockedFor("code");
      setWait(left);
      if (!left) setMessage("");
    }, 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  if (!request) return null;

  const reject = (text: string) => {
    setDigits("");
    setMessage(text);
    busy.current = false;
  };

  const submit = async (code: string) => {
    if (busy.current) return;
    busy.current = true;
    if (step === "ask") {
      const answer = await checkCloudCode(code);
      if (answer === "ok") return request.resolve(true);
      if (answer === "locked") {
        setWait(lockedFor("code"));
        return reject("Demasiadas tentativas.");
      }
      return reject(`Código errado. Restam ${triesLeft("code")} ${triesLeft("code") === 1 ? "tentativa" : "tentativas"}.`);
    }
    if (step === "create") {
      setFirst(code);
      setDigits("");
      setStep("repeat");
      setMessage("");
      busy.current = false;
      return;
    }
    if (step === "repeat") {
      if (code !== first) {
        setStep("create");
        setFirst("");
        return reject("Os códigos não são iguais. Começa de novo.");
      }
      await setCloudCode(code);
      request.resolve(true);
    }
  };

  const press = (key: string) => {
    if (wait > 0 || busy.current || digits.length >= CODE_LENGTH) return;
    tick();
    const next = digits + key;
    setDigits(next);
    setMessage("");
    if (next.length === CODE_LENGTH) setTimeout(() => void submit(next), 120);
  };

  const erase = () => {
    if (busy.current) return;
    tick();
    setDigits((d) => d.slice(0, -1));
  };

  const forgot = async () => {
    const answer = await checkPassword(password);
    if (answer === "ok") {
      setPassword("");
      setMessage("");
      setStep("create");
      return;
    }
    setMessage(answer === "locked" ? `Demasiadas tentativas. Tenta de novo daqui a ${lockedFor("password")} s.` : "Senha errada.");
  };

  const title = step === "ask" ? "Código da nuvem" : step === "create" ? "Cria um código da nuvem" : step === "repeat" ? "Repete o código" : "Esqueceste o código?";
  const subtitle =
    step === "ask"
      ? request.reason
      : step === "forgot"
        ? accountExists()
          ? "Escreve a senha da tua conta Starbook para criares um código novo."
          : "Para recuperares o código precisas de uma conta Starbook, e ainda não tens uma. Cria uma conta no Perfil para poderes recuperá-lo."
        : `${CODE_LENGTH} números. Vai ser pedido sempre que guardares algo na nuvem.`;

  const textButton = (label: string, onPress: () => void, color: string = c.muted) => (
    <Pressable accessibilityRole="button" onPress={() => { tick(); onPress(); }} hitSlop={10} style={{ minHeight: 44, justifyContent: "center" }}>
      <Text style={{ fontSize: 16, fontWeight: "600", color }}>{label}</Text>
    </Pressable>
  );

  return (
    <Modal visible animationType="slide" statusBarTranslucent onRequestClose={() => request.resolve(false)}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: c.page, paddingTop: insets.top + space.margin, paddingBottom: insets.bottom + space.inset, paddingHorizontal: space.margin }}>
        <View style={{ alignItems: "center" }}>
          <SymbolView name={glyph("lock.fill", "lock")} size={40} tintColor={blue} />
          <Text accessibilityRole="header" style={{ fontSize: 24, fontWeight: "700", color: c.text, marginTop: space.inset, textAlign: "center" }}>{title}</Text>
          <Text style={{ fontSize: 15, color: c.muted, marginTop: space.stack, textAlign: "center" }}>{subtitle}</Text>
        </View>

        {step === "forgot" ? (
          <View style={{ marginTop: space.group }}>
            {accountExists() ? (
              <>
                <TextInput
                  accessibilityLabel="Senha da conta"
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Senha da conta"
                  placeholderTextColor={c.muted}
                  secureTextEntry
                  autoCapitalize="none"
                  style={{ minHeight: 54, borderRadius: 16, paddingHorizontal: space.inset, fontSize: 16, color: c.text, backgroundColor: c.card }}
                />
                <Pressable
                  accessibilityRole="button"
                  onPress={() => { tick(); void forgot(); }}
                  style={{ minHeight: 56, borderRadius: 28, backgroundColor: blue, alignItems: "center", justifyContent: "center", marginTop: space.inset }}
                >
                  <Text style={{ fontSize: 16, fontWeight: "700", color: onBlue }}>Continuar</Text>
                </Pressable>
              </>
            ) : null}
            <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, color: "#d64545", textAlign: "center", marginTop: space.inset }}>{message}</Text>
            <View style={{ alignItems: "center", marginTop: space.stack }}>{textButton("Voltar", () => { setStep("ask"); setMessage(""); })}</View>
          </View>
        ) : (
          <>
            <View accessibilityLabel={`${digits.length} de ${CODE_LENGTH} números`} style={{ flexDirection: "row", justifyContent: "center", gap: space.inset, marginTop: space.group }}>
              {Array.from({ length: CODE_LENGTH }, (_, i) => (
                <View key={i} style={{ width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: blue, backgroundColor: i < digits.length ? blue : "transparent" }} />
              ))}
            </View>
            <Text accessibilityLiveRegion="polite" style={{ minHeight: 40, fontSize: 14, color: "#d64545", textAlign: "center", marginTop: space.inset }}>
              {wait > 0 ? `Demasiadas tentativas. Tenta de novo daqui a ${wait} s.` : message}
            </Text>

            <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
              <View style={{ width: 288, flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: space.inset }}>
                {keys.map((k) => (
                  <Pressable key={k} accessibilityRole="button" accessibilityLabel={k} onPress={() => press(k)} style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: c.card, alignItems: "center", justifyContent: "center" }}>
                    <Text style={{ fontSize: 30, fontWeight: "500", color: c.text }}>{k}</Text>
                  </Pressable>
                ))}
                <View style={{ width: 84, height: 84 }} />
                <Pressable accessibilityRole="button" accessibilityLabel="0" onPress={() => press("0")} style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: c.card, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ fontSize: 30, fontWeight: "500", color: c.text }}>0</Text>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel="Apagar" onPress={erase} style={{ width: 84, height: 84, alignItems: "center", justifyContent: "center" }}>
                  <SymbolView name={glyph("delete.left", "backspace")} size={28} tintColor={c.text} />
                </Pressable>
              </View>
            </View>

            {step === "ask" && finger ? (
              <View style={{ alignItems: "center", marginBottom: space.stack }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Usar impressão digital"
                  onPress={() => {
                    tick();
                    void confirmWithBiometric(request.reason).then((ok) => ok && request.resolve(true));
                  }}
                  style={{ flexDirection: "row", alignItems: "center", gap: space.item, minHeight: 48, paddingHorizontal: space.margin, borderRadius: 24, backgroundColor: c.card }}
                >
                  <SymbolView name={glyph("touchid", "fingerprint")} size={26} tintColor={blue} />
                  <Text style={{ fontSize: 16, fontWeight: "600", color: blue }}>Usar impressão digital</Text>
                </Pressable>
              </View>
            ) : null}
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              {textButton("Cancelar", () => request.resolve(false))}
              {step === "ask" ? textButton("Esqueci o código", () => { setStep("forgot"); setMessage(""); }, blue) : null}
            </View>
          </>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}
