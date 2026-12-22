import { ActivityIndicator, Text, View } from "react-native";

import { useSurface } from "@/lib/folders";
import { space } from "@/lib/theme";

/** A spinner, with an optional line under it, for a page or a section waiting for the phone's information. */
export function Loading({ label, size = "large", compact = false }: { label?: string; size?: "small" | "large"; compact?: boolean }) {
  const c = useSurface();
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label ?? "A carregar"}
      accessibilityLiveRegion="polite"
      style={{ alignItems: "center", justifyContent: "center", gap: space.item, paddingVertical: compact ? space.inset : space.pause, paddingHorizontal: space.margin }}
    >
      <ActivityIndicator size={size} color={c.text} />
      {label ? <Text style={{ fontSize: 14, color: c.muted, textAlign: "center" }}>{label}</Text> : null}
    </View>
  );
}
