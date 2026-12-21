import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, View, type GestureResponderEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RowSeparator, StoryRow } from "@/components/StoryRow";
import { stories } from "@/lib/content";
import { glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { space } from "@/lib/theme";

/** Omnia's one search page: every search bar and button opens it. */
const filters = [
  { title: "Categoria", options: ["Todas", "Documentos", "Fotografias", "Vídeos", "Música"] },
  { title: "Data", options: ["Qualquer data", "Hoje", "Últimos 7 dias", "Últimos 30 dias"] },
  { title: "Ordenar por", options: ["Mais recentes", "Nome", "Tamanho"] },
];

const icons = {
  back: glyph("chevron.left", "arrow_back"),
  down: glyph("chevron.down", "arrow_drop_down"),
  clear: glyph("xmark", "close"),
};

/** Lowercase with accents removed, so "cafe" finds "café". */
function fold(text: string) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export default function PesquisaScreen() {
  const insets = useSafeAreaInsets();
  const c = useSurface();
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [menu, setMenu] = useState<{ filter: (typeof filters)[number]; x: number; y: number } | null>(null);

  const q = fold(query.trim());
  const results = q ? stories.filter((s) => fold(`${s.title} ${s.deck} ${s.section} ${s.author} ${s.body.join(" ")}`).includes(q)) : [];

  const open = (filter: (typeof filters)[number]) => (e: GestureResponderEvent) => {
    tick();
    const { pageX, pageY, locationX, locationY } = e.nativeEvent;
    setMenu({ filter, x: Math.max(space.inset, Math.min(pageX - locationX, 160)), y: pageY - locationY + 48 });
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.card, paddingTop: insets.top }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.item, paddingHorizontal: space.inset, borderBottomWidth: 1, borderBottomColor: c.search }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Voltar" hitSlop={12} onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}>
          <SymbolView name={icons.back} size={26} tintColor={c.text} />
        </Pressable>
        <TextInput
          autoFocus
          value={query}
          onChangeText={setQuery}
          placeholder="Pesquisa"
          placeholderTextColor={c.muted}
          accessibilityLabel="Pesquisa"
          returnKeyType="search"
          autoCorrect={false}
          style={{ flex: 1, minHeight: 64, fontSize: 18, color: c.text }}
        />
        {query ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Limpar pesquisa" hitSlop={12} onPress={() => setQuery("")}>
            <SymbolView name={icons.clear} size={22} tintColor={c.muted} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + space.group }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.stack, padding: space.inset }}>
          {filters.map((f) => (
            <Pressable
              key={f.title}
              accessibilityRole="button"
              accessibilityLabel={f.title}
              onPress={open(f)}
              style={{ borderWidth: 1, borderColor: c.muted, borderRadius: 12, paddingHorizontal: space.inset, minHeight: 44, justifyContent: "center" }}
            >
              <View pointerEvents="none" style={{ flexDirection: "row", alignItems: "center", gap: space.stack }}>
                <Text style={{ fontSize: 15, fontWeight: "500", color: c.text }}>{chosen[f.title] ?? f.title}</Text>
                <SymbolView name={icons.down} size={18} tintColor={c.text} />
              </View>
            </Pressable>
          ))}
        </View>

        {q ? (
          results.length ? (
            results.map((story, i) => (
              <View key={story.id}>
                {i > 0 ? <RowSeparator /> : null}
                <StoryRow story={story} />
              </View>
            ))
          ) : (
            <Text style={{ fontSize: 16, color: c.muted, paddingHorizontal: space.margin }}>Nada encontrado para “{query.trim()}”.</Text>
          )
        ) : (
          <View style={{ paddingHorizontal: space.margin }}>
            <Text accessibilityRole="header" style={{ fontSize: 16, fontWeight: "600", color: c.text }}>Abertos recentemente</Text>
            <Text style={{ fontSize: 15, color: c.muted, marginTop: space.inset }}>Ainda sem ficheiros abertos</Text>
          </View>
        )}
      </ScrollView>

      <Modal visible={menu !== null} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setMenu(null)}>
        <Pressable accessibilityLabel="Fechar menu" onPress={() => setMenu(null)} style={{ flex: 1 }}>
          {menu && (
            <View style={{ position: "absolute", top: menu.y, left: menu.x, width: 220, backgroundColor: c.card, borderRadius: 16, borderWidth: 1, borderColor: c.search, paddingVertical: 8, elevation: 8 }}>
              {menu.filter.options.map((option) => (
                <Pressable
                  key={option}
                  accessibilityRole="button"
                  onPress={() => {
                    tick();
                    setChosen({ ...chosen, [menu.filter.title]: option });
                    setMenu(null);
                  }}
                  style={{ minHeight: 48, justifyContent: "center", paddingHorizontal: space.inset }}
                >
                  <Text style={{ fontSize: 16, color: c.text }}>{option}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </Pressable>
      </Modal>
    </View>
  );
}
