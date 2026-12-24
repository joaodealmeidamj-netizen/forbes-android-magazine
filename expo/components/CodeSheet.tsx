import { SymbolView } from "expo-symbols";
import { useEffect, useRef, useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CODE_LENGTH, lockedFor, triesLeft } from "@/lib/account";
import { checkLockCode } from "@/lib/appLock";
import { glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { space, useAppColorScheme } from "@/lib/theme";

import { CodeDots, Keypad } from "./Keypad";

/**
 * A full-screen keypad to give the app lock code (`verify`) or to make a new one, typed twice (`create`).
 * Shown only while it is needed: the page that opens it mounts it, and `onDone` hands back the code.
 */
export function CodeSheet({ flow, title, subtitle, onDone, onClose }: { flow: "verify" | "create"; title: string; subtitle: string; onDone: (code: string) => void; onClose: () => void }) {
  const c = useSurface();
  const dark = useAppColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const blue = dark ? "#74b0ff" : "#1d6fe0";
  const [digits, setDigits] = useState("");
  const [first, setFirst] = useState("");
  const [message, setMessage] = useState("");
  const [wait, setWait] = useState(lockedFor("applock"));
  const busy = useRef(false);

  // The wait after too many wrong tries counts down on screen.
  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => {
      const left = lockedFor("applock");
      setWait(left);
      if (!left) setMessage("");
    }, 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const reject = (text: string) => {
    setDigits("");
    setMessage(text);
    busy.current = false;
  };

  const submit = async (code: string) => {
    if (busy.current) return;
    busy.current = true;
    if (flow === "verify") {
      const answer = await checkLockCode(code);
      if (answer === "ok") return onDone(code);
      if (answer === "locked") {
        setWait(lockedFor("applock"));
        return reject("Demasiadas tentativas.");
      }
      const left = triesLeft("applock");
      return reject(`Código errado. Restam ${left} ${left === 1 ? "tentativa" : "tentativas"}.`);
    }
    if (!first) {
      setFirst(code);
      setDigits("");
      setMessage("");
      busy.current = false;
      return;
    }
    if (code !== first) {
      setFirst("");
      return reject("Os códigos não são iguais. Começa de novo.");
    }
    onDone(code);
  };

  const press = (key: string) => {
    if (wait > 0 || busy.current || digits.length >= CODE_LENGTH) return;
    tick();
    const next = digits + key;
    setDigits(next);
    setMessage("");
    if (next.length === CODE_LENGTH) setTimeout(() => void submit(next), 120);
  };

  const heading = flow === "create" && first ? "Repete o código" : title;
  const text = flow === "create" && first ? "Escreve outra vez os mesmos números." : subtitle;

  return (
    <Modal visible animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: c.page, paddingTop: insets.top + space.margin, paddingBottom: insets.bottom + space.inset, paddingHorizontal: space.margin }}>
        <View style={{ alignItems: "center" }}>
          <SymbolView name={glyph("lock.fill", "lock")} size={40} tintColor={blue} />
          <Text accessibilityRole="header" style={{ fontSize: 24, fontWeight: "700", color: c.text, marginTop: space.inset, textAlign: "center" }}>{heading}</Text>
          <Text style={{ fontSize: 15, color: c.muted, marginTop: space.stack, textAlign: "center" }}>{text}</Text>
        </View>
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
        <Pressable accessibilityRole="button" onPress={onClose} hitSlop={10} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
          <Text style={{ fontSize: 16, fontWeight: "600", color: c.muted }}>Cancelar</Text>
        </Pressable>
      </View>
    </Modal>
  );
}
