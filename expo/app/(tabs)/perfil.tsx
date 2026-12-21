import { View } from "react-native";

import { EmptyState } from "@/components/native";
import { useTabInsets } from "@/lib/tabInsets";

export default function PerfilScreen() {
  const insets = useTabInsets();
  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <EmptyState title="Perfil" description="A tua Omnia ID chega em breve." />
    </View>
  );
}
