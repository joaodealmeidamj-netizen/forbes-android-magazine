import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { FlatList, Pressable, ScrollView, Text, View } from "react-native";

import { RowSeparator, StoryRow } from "@/components/StoryRow";
import { stories } from "@/lib/content";
import { glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { useTabInsets } from "@/lib/tabInsets";
import { space, useAppColorScheme } from "@/lib/theme";

const categories = ["Para si", "Angola", "Desporto", "Política", "Sociedade", "Tecnologia", "Negócios"];

export default function DiscoverScreen() {
  const insets = useTabInsets();
  const c = useSurface();
  const blue = useAppColorScheme() === "dark" ? "#74b0ff" : "#1d6fe0";
  const [category, setCategory] = useState(categories[0]);
  const data = category === categories[0] ? stories : stories.filter((s) => s.section === category);

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: c.page }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + space.stack, paddingBottom: insets.bottom + space.group }}
      data={data}
      keyExtractor={(s) => s.id}
      renderItem={({ item }) => <StoryRow story={item} />}
      ItemSeparatorComponent={RowSeparator}
      ListHeaderComponent={
        <View>
          <Text accessibilityRole="header" style={{ fontSize: 24, fontWeight: "700", color: c.text, paddingHorizontal: space.margin }}>
            Descobrir
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            accessibilityRole="tablist"
            style={{ marginTop: space.inset, borderBottomWidth: 1, borderBottomColor: c.search }}
            contentContainerStyle={{ paddingHorizontal: space.margin, gap: space.margin }}
          >
            {categories.map((name) => {
              const selected = name === category;
              return (
                <Pressable
                  key={name}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    tick();
                    setCategory(name);
                  }}
                  style={{ minHeight: 44, justifyContent: "center", borderBottomWidth: 3, borderBottomColor: selected ? blue : "transparent" }}
                >
                  <Text style={{ fontSize: 16, fontWeight: selected ? "700" : "500", color: selected ? c.text : c.muted }}>{name}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      }
      ListEmptyComponent={
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: space.group }}>
          <SymbolView name={glyph("newspaper", "newspaper")} size={56} tintColor={c.muted} />
          <Text style={{ fontSize: 19, fontWeight: "700", color: c.text, marginTop: space.inset }}>Ainda sem notícias</Text>
          <Text style={{ fontSize: 15, color: c.muted, textAlign: "center", marginTop: space.stack }}>
            {category === categories[0] ? "As notícias vão aparecer aqui." : `As notícias de ${category} vão aparecer aqui.`}
          </Text>
        </View>
      }
    />
  );
}
