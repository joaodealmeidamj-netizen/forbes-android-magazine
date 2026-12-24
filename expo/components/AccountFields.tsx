import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Pressable, Text, TextInput, type TextInputProps, View } from "react-native";

import { glyph, useSurface } from "@/lib/folders";
import { space, useAppColorScheme } from "@/lib/theme";

/** A labelled box for the account screens. `secret` adds the eye that shows what was typed; `prefix` sits before the text. */
export function Field({ label, secret, prefix, error, onFocus, onBlur, ...props }: TextInputProps & { label: string; secret?: boolean; prefix?: string; error?: string }) {
  const c = useSurface();
  const dark = useAppColorScheme() === "dark";
  const [shown, setShown] = useState(false);
  const [focused, setFocused] = useState(false);
  const blue = dark ? "#74b0ff" : "#1d6fe0";
  const ring = error ? "#d64545" : focused ? blue : "transparent";
  return (
    <View style={{ marginTop: space.inset }}>
      <Text style={{ fontSize: 14, fontWeight: "600", color: focused ? blue : c.text, marginBottom: space.stack }}>{label}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", minHeight: 58, borderRadius: 16, backgroundColor: c.card, borderWidth: 2, borderColor: ring, paddingHorizontal: space.inset, gap: space.item }}>
        {prefix ? <Text style={{ fontSize: 17, fontWeight: "700", color: c.text }}>{prefix}</Text> : null}
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={c.muted}
          secureTextEntry={secret && !shown}
          autoCapitalize="none"
          autoCorrect={false}
          selectionColor={blue}
          cursorColor={blue}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={{ flex: 1, minHeight: 54, fontSize: 18, color: c.text }}
          {...props}
        />
        {secret ? (
          <Pressable accessibilityRole="button" accessibilityLabel={shown ? "Esconder a senha" : "Mostrar a senha"} onPress={() => setShown(!shown)} hitSlop={10}>
            <SymbolView name={shown ? glyph("eye.slash", "visibility_off") : glyph("eye", "visibility")} size={22} tintColor={c.muted} />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text accessibilityLiveRegion="polite" style={{ fontSize: 13, color: "#d64545", marginTop: 6 }}>{error}</Text> : null}
    </View>
  );
}
