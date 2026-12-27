import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CodeSheet } from "@/components/CodeSheet";
import { ScreenTop } from "@/components/ScreenTop";
import { changeCode, DELAYS, holdLock, setDelay, setFinger, turnOff, turnOn, useAppLock } from "@/lib/appLock";
import { biometricAvailable, confirmWithBiometric } from "@/lib/biometric";
import { glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { showPanel } from "@/lib/panel";
import { space, useAppColorScheme } from "@/lib/theme";

type Sheet = "on" | "off" | "change-verify" | "change-create" | null;

/** Turns the app lock on or off, and sets the way in: a code, a fingerprint, and how soon it locks again. */
export default function LockSettingsScreen() {
  const c = useSurface();
  const dark = useAppColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const lock = useAppLock();
  const blue = dark ? "#74b0ff" : "#1d6fe0";
  const [sheet, setSheet] = useState<Sheet>(null);
  const [canFinger, setCanFinger] = useState<boolean | null>(null);

  // Whether the phone has a fingerprint registered, asked when the page opens.
  useEffect(() => {
    void biometricAvailable().then(setCanFinger);
  }, []);

  const card = { backgroundColor: c.card, borderRadius: 22, marginTop: space.inset, overflow: "hidden" } as const;

  const askFinger = async () => {
    holdLock();
    if (await confirmWithBiometric("Confirma a tua impressão digital")) setFinger(true);
  };

  const enabled = async (code: string) => {
    await turnOn(code);
    setSheet(null);
    if (await biometricAvailable()) {
      showPanel({
        icon: glyph("touchid", "fingerprint"),
        title: "Bloqueio ligado",
        text: "Queres abrir o Starbook também com a impressão digital? O código continua a funcionar.",
        choices: [
          { label: "Usar impressão digital", onPress: () => void askFinger() },
          { label: "Só com o código", onPress: () => {} },
        ],
      });
    }
  };

  const row = (title: string, subtitle: string, right: React.ReactNode, onPress?: () => void, first = false) => (
    <Pressable
      accessibilityRole={onPress ? "button" : undefined}
      disabled={!onPress}
      onPress={() => {
        tick();
        onPress?.();
      }}
      style={{ flexDirection: "row", alignItems: "center", gap: space.inset, minHeight: 64, paddingHorizontal: space.inset, paddingVertical: space.item, borderTopWidth: first ? 0 : 1, borderTopColor: c.search }}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 17, fontWeight: "600", color: c.text }}>{title}</Text>
        <Text style={{ fontSize: 14, color: c.muted, marginTop: 2 }}>{subtitle}</Text>
      </View>
      {right}
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.page }}>
      <ScreenTop title="Bloqueio da app" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.margin, paddingBottom: insets.bottom + space.group }}>
        <Text style={{ fontSize: 15, color: c.muted }}>Com o bloqueio ligado, o Starbook pede o teu código ou a tua impressão digital sempre que a abres. Os teus ficheiros ficam protegidos de quem pegar no telefone.</Text>

        <View style={card}>
          {row(
            "Bloquear o Starbook",
            lock.enabled ? "Ligado" : "Desligado",
            <Switch accessibilityLabel="Bloquear o Starbook" value={lock.enabled} onValueChange={(on) => setSheet(on ? "on" : "off")} />,
            () => setSheet(lock.enabled ? "off" : "on"),
            true,
          )}
        </View>

        {lock.enabled ? (
          <>
            <View style={card}>
              {row("Mudar o código", "Escolhe outros 6 números", <SymbolView name={glyph("chevron.right", "chevron_right")} size={18} tintColor={c.muted} />, () => setSheet("change-verify"), true)}
              {row(
                "Impressão digital",
                canFinger ? (lock.finger ? "Ligada" : "Desligada") : "Este telefone não tem nenhuma impressão digital registada",
                <Switch accessibilityLabel="Impressão digital" disabled={!canFinger} value={lock.finger} onValueChange={(on) => (on ? void askFinger() : setFinger(false))} />,
                canFinger ? () => (lock.finger ? setFinger(false) : void askFinger()) : undefined,
              )}
            </View>

            <Text style={{ fontSize: 15, fontWeight: "700", color: c.text, marginTop: space.group }}>Bloquear</Text>
            <View style={card}>
              {DELAYS.map((d, i) =>
                row(
                  d.label,
                  d.value === 0 ? "Pede o código sempre que voltas ao Starbook" : "Se voltares antes, não pede o código",
                  <SymbolView name={lock.delay === d.value ? glyph("largecircle.fill.circle", "radio_button_checked") : glyph("circle", "radio_button_unchecked")} size={24} tintColor={lock.delay === d.value ? blue : c.muted} />,
                  () => setDelay(d.value),
                  i === 0,
                ),
              )}
            </View>
            <Text style={{ fontSize: 13, color: c.muted, marginTop: space.inset }}>Se te esqueceres do código, podes desligar o bloqueio com a senha da tua conta Starbook.</Text>
          </>
        ) : null}
      </ScrollView>

      {sheet === "on" ? <CodeSheetCreate onDone={enabled} onClose={() => setSheet(null)} /> : null}
      {sheet === "off" ? <CodeSheet flow="verify" title="Desligar o bloqueio" subtitle="Escreve o teu código para confirmares." onDone={() => void turnOff().then(() => setSheet(null))} onClose={() => setSheet(null)} /> : null}
      {sheet === "change-verify" ? <CodeSheet flow="verify" title="Código atual" subtitle="Escreve o código que usas agora." onDone={() => setSheet("change-create")} onClose={() => setSheet(null)} /> : null}
      {sheet === "change-create" ? <CodeSheet flow="create" title="Novo código" subtitle="Escolhe 6 números." onDone={(code) => void changeCode(code).then(() => setSheet(null))} onClose={() => setSheet(null)} /> : null}
    </View>
  );
}

function CodeSheetCreate({ onDone, onClose }: { onDone: (code: string) => void; onClose: () => void }) {
  return <CodeSheet flow="create" title="Cria um código" subtitle="Escolhe 6 números. Vão ser pedidos sempre que abrires o Starbook." onDone={onDone} onClose={onClose} />;
}
