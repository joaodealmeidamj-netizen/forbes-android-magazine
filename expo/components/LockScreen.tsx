import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { useEffect, useRef, useState } from "react";
import { Modal, Pressable, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { accountExists, CODE_LENGTH, lockedFor, triesLeft } from "@/lib/account";
import { finishUnlock, resetWithPassword, unlock, unlockWithFinger, useAppLock } from "@/lib/appLock";
import { glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { space, useAppColorScheme } from "@/lib/theme";

import { CodeDots, Keypad } from "./Keypad";
import { SuccessMark } from "./SuccessMark";

/** Covers the whole app while it is locked, until the right code (or fingerprint) is given. */
export function LockScreen() {
  const lock = useAppLock();
  const c = useSurface();
  const dark = useAppColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const blue = dark ? "#74b0ff" : "#1d6fe0";
  const onBlue = dark ? "#0d0d0d" : "#ffffff";
  const [digits, setDigits] = useState("");
  const [message, setMessage] = useState("");
  const [wait, setWait] = useState(0);
  const [forgot, setForgot] = useState(false);
  const [opened, setOpened] = useState(false);
  const [password, setPassword] = useState("");
  const busy = useRef(false);

  // Each time it locks, start clean; with a fingerprint turned on, ask for it at once and keep the keypad if refused.
  const finger = async () => {
    if (await unlockWithFinger()) setOpened(true);
  };

  useEffect(() => {
    if (!lock.locked) return;
    setDigits("");
    setMessage("");
    setPassword("");
    setForgot(false);
    setOpened(false);
    setWait(lockedFor("applock"));
    busy.current = false;
    if (!lock.finger) return;
    const timer = setTimeout(() => void finger(), 350);
    return () => clearTimeout(timer);
  }, [lock.locked, lock.finger]);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => {
      const left = lockedFor("applock");
      setWait(left);
      if (!left) setMessage("");
    }, 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  if (!lock.locked) return null;

  const submit = async (code: string) => {
    if (busy.current) return;
    busy.current = true;
    const answer = await unlock(code);
    if (answer === "ok") return setOpened(true);
    setDigits("");
    busy.current = false;
    if (answer === "locked") {
      setWait(lockedFor("applock"));
      return setMessage("Demasiadas tentativas.");
    }
    const left = triesLeft("applock");
    setMessage(`Código errado. Restam ${left} ${left === 1 ? "tentativa" : "tentativas"}.`);
  };

  const press = (key: string) => {
    if (wait > 0 || busy.current || digits.length >= CODE_LENGTH) return;
    tick();
    const next = digits + key;
    setDigits(next);
    setMessage("");
    if (next.length === CODE_LENGTH) setTimeout(() => void submit(next), 120);
  };

  const recover = async () => {
    const answer = await resetWithPassword(password);
    if (answer === "ok") return;
    setMessage(answer === "locked" ? `Demasiadas tentativas. Tenta de novo daqui a ${lockedFor("password")} s.` : "Senha errada.");
  };

  const textButton = (label: string, onPress: () => void, color: string = c.muted) => (
    <Pressable accessibilityRole="button" onPress={() => { tick(); onPress(); }} hitSlop={10} style={{ minHeight: 44, justifyContent: "center" }}>
      <Text style={{ fontSize: 16, fontWeight: "600", color }}>{label}</Text>
    </Pressable>
  );

  // The code or the fingerprint was right: the ring turns, the tick draws, and then the app shows.
  if (opened) {
    return (
      <Modal visible animationType="none" statusBarTranslucent onRequestClose={() => {}}>
        <View style={{ flex: 1, backgroundColor: c.page, alignItems: "center", justifyContent: "center" }}>
          <SuccessMark onDone={finishUnlock} />
        </View>
      </Modal>
    );
  }

  // The back button does nothing here: the way in is the code.
  return (
    <Modal visible animationType="fade" statusBarTranslucent onRequestClose={() => {}}>
      <View style={{ flex: 1, backgroundColor: c.page, paddingTop: insets.top + space.margin, paddingBottom: insets.bottom + space.inset, paddingHorizontal: space.margin }}>
        <View style={{ alignItems: "center" }}>
          <Image source={require("../assets/omnia-symbol.png")} contentFit="contain" tintColor={c.text} style={{ width: 56, height: 60 }} />
          <Text accessibilityRole="header" style={{ fontSize: 24, fontWeight: "700", color: c.text, marginTop: space.inset, textAlign: "center" }}>{forgot ? "Esqueceste o código?" : "Omnia bloqueada"}</Text>
          <Text style={{ fontSize: 15, color: c.muted, marginTop: space.stack, textAlign: "center" }}>
            {forgot
              ? accountExists()
                ? "Escreve a senha da tua conta para desligares o bloqueio. Depois podes criar outro código."
                : "Sem conta Omnia não é possível recuperar o código. Cria uma conta antes de ligares o bloqueio da próxima vez."
              : "Escreve o teu código para abrir."}
          </Text>
        </View>

        {forgot ? (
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
                <Pressable accessibilityRole="button" onPress={() => { tick(); void recover(); }} style={{ minHeight: 56, borderRadius: 28, backgroundColor: blue, alignItems: "center", justifyContent: "center", marginTop: space.inset }}>
                  <Text style={{ fontSize: 16, fontWeight: "700", color: onBlue }}>Desligar o bloqueio</Text>
                </Pressable>
              </>
            ) : null}
            <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, color: "#d64545", textAlign: "center", marginTop: space.inset }}>{message}</Text>
            <View style={{ alignItems: "center", marginTop: space.stack }}>{textButton("Voltar", () => { setForgot(false); setMessage(""); })}</View>
          </View>
        ) : (
          <>
            <View style={{ marginTop: space.group }}>
              <CodeDots filled={digits.length} length={CODE_LENGTH} />
            </View>
            <Text accessibilityLiveRegion="polite" style={{ minHeight: 40, fontSize: 14, color: "#d64545", textAlign: "center", marginTop: space.inset }}>
              {wait > 0 ? `Demasiadas tentativas. Tenta de novo daqui a ${wait} s.` : message}
            </Text>
            <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
              <Keypad
                onKey={press}
                onErase={() => {
                  if (busy.current) return;
                  tick();
                  setDigits((d) => d.slice(0, -1));
                }}
              />
            </View>
            {lock.finger ? (
              <View style={{ alignItems: "center", marginBottom: space.stack }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Usar impressão digital"
                  onPress={() => {
                    tick();
                    void finger();
                  }}
                  style={{ flexDirection: "row", alignItems: "center", gap: space.item, minHeight: 48, paddingHorizontal: space.margin, borderRadius: 24, backgroundColor: c.card }}
                >
                  <SymbolView name={glyph("touchid", "fingerprint")} size={26} tintColor={blue} />
                  <Text style={{ fontSize: 16, fontWeight: "600", color: blue }}>Usar impressão digital</Text>
                </Pressable>
              </View>
            ) : null}
            <View style={{ alignItems: "center" }}>{textButton("Esqueci o código", () => { setForgot(true); setMessage(""); }, blue)}</View>
          </>
        )}
      </View>
    </Modal>
  );
}
