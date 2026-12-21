import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { closePanel, usePanel } from "@/lib/panel";
import { space, useAppColorScheme } from "@/lib/theme";

/** The sheet every action button opens. Mounted once in the root layout. */
export function PanelHost() {
  const panel = usePanel();
  const insets = useSafeAreaInsets();
  const c = useSurface();
  const dark = useAppColorScheme() === "dark";
  const blue = dark ? "#74b0ff" : "#1d6fe0";
  const onBlue = dark ? "#0d0d0d" : "#ffffff";
  const [value, setValue] = useState("");
  useEffect(() => setValue(panel?.input?.initial ?? ""), [panel]);

  if (!panel) return null;
  const { input, choices } = panel;
  const submit = () => {
    if (!input || !value.trim()) return;
    tick();
    closePanel();
    input.onSubmit(value.trim());
  };

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={closePanel}>
      <KeyboardAvoidingView style={{ flex: 1, justifyContent: "flex-end" }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <Pressable accessibilityLabel="Fechar painel" onPress={closePanel} style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, backgroundColor: "#00000066" }} />
        <View accessibilityViewIsModal style={{ maxHeight: "80%", backgroundColor: c.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: space.margin, paddingBottom: insets.bottom + space.margin }}>
          <ScrollView keyboardShouldPersistTaps="handled" bounces={false}>
            <View style={{ alignItems: "center" }}>
              <SymbolView name={panel.icon} size={40} tintColor={blue} />
              <Text accessibilityRole="header" style={{ fontSize: 20, fontWeight: "700", color: c.text, marginTop: space.item, textAlign: "center" }}>{panel.title}</Text>
              <Text style={{ fontSize: 15, lineHeight: 22, color: c.muted, marginTop: space.stack, textAlign: "center" }}>{panel.text}</Text>
            </View>

            {input ? (
              <TextInput
                autoFocus
                value={value}
                onChangeText={setValue}
                onSubmitEditing={submit}
                placeholder={input.placeholder}
                placeholderTextColor={c.muted}
                accessibilityLabel={input.placeholder}
                maxLength={40}
                style={{ minHeight: 52, borderRadius: 16, paddingHorizontal: space.inset, fontSize: 16, color: c.text, backgroundColor: c.search, marginTop: space.margin }}
              />
            ) : null}

            {choices?.map((choice) => (
              <Pressable
                key={choice.label}
                accessibilityRole="button"
                accessibilityState={{ selected: choice.selected }}
                onPress={() => {
                  tick();
                  closePanel();
                  choice.onPress();
                }}
                style={{ flexDirection: "row", alignItems: "center", minHeight: 52, borderBottomWidth: 1, borderBottomColor: c.search }}
              >
                <Text style={{ flex: 1, fontSize: 16, color: choice.danger ? "#d64545" : c.text }}>{choice.label}</Text>
                {choice.selected ? <SymbolView name={{ ios: "checkmark", android: "check", web: "check" }} size={20} tintColor={blue} /> : null}
              </Pressable>
            ))}

            <Pressable
              accessibilityRole="button"
              onPress={input ? submit : closePanel}
              style={{ minHeight: 52, borderRadius: 26, backgroundColor: blue, alignItems: "center", justifyContent: "center", marginTop: space.margin, opacity: input && !value.trim() ? 0.4 : 1 }}
            >
              <Text style={{ fontSize: 16, fontWeight: "700", color: onBlue }}>{input ? input.label : "Fechar"}</Text>
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
