import { useState } from "react";
import { Pressable, Text } from "react-native";

import { SetupPage } from "@/components/SetupPage";
import { tick } from "@/lib/haptics";
import { finishOnboarding } from "@/lib/onboarding";

function Option({ title, text, onPress }: { title: string; text: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        tick();
        onPress();
      }}
      style={{ borderWidth: 1, borderColor: "#e4e4e4", borderRadius: 18, padding: 18, marginTop: 12 }}
    >
      <Text style={{ color: "#111111", fontSize: 18, fontWeight: "700" }}>{title}</Text>
      <Text style={{ color: "#5f5f5f", fontSize: 14, marginTop: 6 }}>{text}</Text>
    </Pressable>
  );
}

export default function UsageScreen() {
  const [soon, setSoon] = useState(false);

  return (
    <SetupPage
      step={2}
      icon="☁️"
      title="Como queres utilizar a Omnia?"
      text="Podes começar sem conta e associar uma Omnia ID posteriormente."
    >
      <Option title="Continuar sem conta" text="Utiliza a Omnia no teu dispositivo." onPress={finishOnboarding} />
      <Option
        title="Criar Omnia ID"
        text={soon ? "Em breve. Para já, continua sem conta." : "Ativa a tua identidade Omnia e prepara a sincronização na nuvem."}
        onPress={() => setSoon(true)}
      />
    </SetupPage>
  );
}
