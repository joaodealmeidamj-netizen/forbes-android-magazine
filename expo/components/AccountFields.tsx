import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Pressable, Text, TextInput, type TextInputProps, View } from "react-native";

import { glyph, useSurface } from "@/lib/folders";
import { space } from "@/lib/theme";

/** A labelled box for the account screens. `secret` adds the eye that shows what was typed; `prefix` sits before the text. */
export function Field({ label, secret, prefix, error, ...props }: TextInputProps & { label: string; secret?: boolean; prefix?: string; error?: string }) {
  const c = useSurface();
  const [shown, setShown] = useState(false);
  return (
    <View style={{ marginTop: space.inset }}>
      <Text style={{ fontSize: 14, fontWeight: "600", color: c.text, marginBottom: space.stack }}>{label}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", minHeight: 54, borderRadius: 16, backgroundColor: c.card, borderWidth: error ? 1.5 : 0, borderColor: "#d64545", paddingHorizontal: space.inset, gap: space.item }}>
        {prefix ? <Text style={{ fontSize: 16, fontWeight: "600", color: c.muted }}>{prefix}</Text> : null}
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={c.muted}
          secureTextEntry={secret && !shown}
          autoCapitalize="none"
          autoCorrect={false}
          style={{ flex: 1, minHeight: 54, fontSize: 16, color: c.text }}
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
