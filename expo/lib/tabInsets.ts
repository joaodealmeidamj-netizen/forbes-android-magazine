import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";

/** Padding a tab screen's scroll content needs: the iPhone's native tab bar insets it itself; Android and web clear the floating bar. */
export function useTabInsets(): { top: number; bottom: number } {
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  return {
    top: Platform.OS === "ios" ? 0 : insets.top,
    bottom: Platform.OS === "ios" ? 0 : clearance,
  };
}
