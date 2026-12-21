import { router } from "expo-router";
import { Pressable, Text } from "react-native";

import { SetupPage } from "@/components/SetupPage";
import { tick } from "@/lib/haptics";

// Screen only for now: the button moves on without asking Android for any permission.
export default function PermissionScreen() {
  return (
    <SetupPage
      step={1}
      icon="📂"
      title="Permitir acesso aos ficheiros"
      text="A Omnia precisa de autorização para encontrar e organizar os ficheiros que escolheres no teu dispositivo."
    >
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          tick();
          router.push("/utilizar");
        }}
        style={{ backgroundColor: "#000000", borderRadius: 999, minHeight: 56, alignItems: "center", justifyContent: "center" }}
      >
        <Text style={{ color: "#ffffff", fontSize: 17, fontWeight: "700" }}>Permitir acesso</Text>
      </Pressable>
      <Text style={{ color: "#5f5f5f", fontSize: 13, textAlign: "center", marginTop: 12 }}>
        Também podes escolher ficheiros individualmente mais tarde.
      </Text>
    </SetupPage>
  );
}
