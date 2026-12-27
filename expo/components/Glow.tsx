import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet } from "react-native";

import { useAppColorScheme } from "@/lib/theme";

/** A soft blue light that fades down from the top of a first-opening page, behind everything else. */
export function Glow() {
  const dark = useAppColorScheme() === "dark";
  return (
    <LinearGradient
      pointerEvents="none"
      colors={dark ? ["#3b3fe055", "#3b3fe014", "#3b3fe000"] : ["#4b5be02e", "#4b5be00d", "#4b5be000"]}
      locations={[0, 0.45, 1]}
      style={[StyleSheet.absoluteFill, { height: 460 }]}
    />
  );
}
