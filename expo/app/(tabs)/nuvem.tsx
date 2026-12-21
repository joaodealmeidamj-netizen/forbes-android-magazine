import { View } from "react-native";

import { EmptyState } from "@/components/native";
import { useTabInsets } from "@/lib/tabInsets";

export default function NuvemScreen() {
  const insets = useTabInsets();
  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <EmptyState title="Nuvem" description="A sincronização na nuvem chega em breve." />
    </View>
  );
}
