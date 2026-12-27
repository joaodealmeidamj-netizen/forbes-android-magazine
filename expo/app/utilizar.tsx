import { router } from "expo-router";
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
        text="Ativa a tua identidade Omnia para publicares e participares nas comunidades."
        onPress={() => router.push("/criar-conta")}
      />
      <Option title="Já tenho conta" text="Entra com o número de telefone ou a Omnia ID, e a senha." onPress={() => router.push("/entrar")} />
    </SetupPage>
  );
}
