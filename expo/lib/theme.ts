import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Starbook's idea: a business magazine off the newsstand. Full-bleed photographs, headlines in a high-contrast
// serif (Gloock), black ink on white paper, the masthead red for section names and selection; pages turn.
// Hex mirror of the RGB channels in global.css — change a token in both places.
export const palette = {
  light: {
    background: "#ffffff",
    foreground: "#111111",
    card: "#f5f5f5",
    cardForeground: "#111111",
    primary: "#c4122f",
    primaryForeground: "#ffffff",
    secondary: "#eeeeee",
    secondaryForeground: "#111111",
    muted: "#eeeeee",
    mutedForeground: "#5f5f5f",
    destructive: "#c4122f",
    destructiveForeground: "#ffffff",
    border: "#e4e4e4",
    input: "#eeeeee",
  },
  dark: {
    background: "#0d0d0d",
    foreground: "#f5f5f5",
    card: "#1a1a1a",
    cardForeground: "#f5f5f5",
    primary: "#ff626e",
    primaryForeground: "#1a0508",
    secondary: "#232323",
    secondaryForeground: "#f5f5f5",
    muted: "#232323",
    mutedForeground: "#a3a3a3",
    destructive: "#ff626e",
    destructiveForeground: "#1a0508",
    border: "#2b2b2b",
    input: "#232323",
  },
} as const;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = (typeof palette)[ColorScheme];

// NativeWind's store is what `dark:` utilities read, so hook colors and utilities cannot disagree.
export function useAppColorScheme(): ColorScheme {
  return useColorScheme().colorScheme === "dark" ? "dark" : "light";
}

export function useThemeColors(): ThemeColors {
  return palette[useAppColorScheme()];
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 *
 * iOS swaps it natively when the appearance changes. Android and web return the value for the scheme at the time
 * of the call, so call it while rendering a component that re-renders on a scheme change (one using `useThemeColors`).
 */
export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(scheme: ColorScheme, base: Theme): Theme {
  const colors = palette[scheme];
  return {
    ...base,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme("light", DefaultTheme),
  dark: navigationTheme("dark", DarkTheme),
};
