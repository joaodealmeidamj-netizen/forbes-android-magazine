import { useMemo, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Text, View } from "react-native";

import { RowSeparator, StoryRow } from "@/components/StoryRow";
import { Input } from "@/components/ui/Input";
import { stories } from "@/lib/content";
import { serif } from "@/lib/fonts";
import { useTabInsets } from "@/lib/tabInsets";
import { space } from "@/lib/theme";

/** Lowercase with accents removed, so "cafe" finds "café". */
function fold(text: string) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export default function SearchScreen() {
  const insets = useTabInsets();
  const [query, setQuery] = useState("");
  const results = useMemo(() => {
    const q = fold(query.trim());
    if (!q) return stories;
    return stories.filter((s) => fold(`${s.title} ${s.deck} ${s.section} ${s.author} ${s.body.join(" ")}`).includes(q));
  }, [query]);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <FlatList
        className="flex-1 bg-background"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + space.group }}
        data={results}
        keyExtractor={(s) => s.id}
        renderItem={({ item }) => <StoryRow story={item} />}
        ItemSeparatorComponent={RowSeparator}
        ListHeaderComponent={
          <View className="gap-inset px-margin pb-stack pt-stack">
            <Text accessibilityRole="header" className="text-foreground" style={{ fontFamily: serif, fontSize: 34, lineHeight: 40 }}>
              Descobrir
            </Text>
            <Input
              value={query}
              onChangeText={setQuery}
              placeholder="Pesquisar ficheiros e conteúdos"
              accessibilityLabel="Pesquisar"
              returnKeyType="search"
              autoCorrect={false}
              clearButtonMode="while-editing"
            />
          </View>
        }
        ListEmptyComponent={
          <Text className="px-margin pt-group text-[17px] text-muted-foreground">{query.trim() ? `Nada encontrado para “${query.trim()}”.` : "Ainda não há conteúdos para descobrir."}</Text>
        }
      />
    </KeyboardAvoidingView>
  );
}
