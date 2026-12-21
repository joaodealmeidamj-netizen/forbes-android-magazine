import { router } from "expo-router";
import { FlatList, Pressable, Text, View } from "react-native";

import { RowSeparator, StoryRow } from "@/components/StoryRow";
import { stories } from "@/lib/content";
import { serif } from "@/lib/fonts";
import { useTabInsets } from "@/lib/tabInsets";
import { space } from "@/lib/theme";

export default function SearchScreen() {
  const insets = useTabInsets();

  return (
    <FlatList
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + space.group }}
      data={stories}
      keyExtractor={(s) => s.id}
      renderItem={({ item }) => <StoryRow story={item} />}
      ItemSeparatorComponent={RowSeparator}
      ListHeaderComponent={
        <View className="gap-inset px-margin pb-stack pt-stack">
          <Text accessibilityRole="header" className="text-foreground" style={{ fontFamily: serif, fontSize: 34, lineHeight: 40 }}>
            Descobrir
          </Text>
          <Pressable accessibilityRole="search" accessibilityLabel="Pesquisar" onPress={() => router.push("/pesquisa")} className="rounded-2xl bg-muted px-inset py-inset">
            <Text className="text-[16px] text-muted-foreground">Pesquisar ficheiros e conteúdos</Text>
          </Pressable>
        </View>
      }
      ListEmptyComponent={<Text className="px-margin pt-group text-[17px] text-muted-foreground">Ainda não há conteúdos para descobrir.</Text>}
    />
  );
}
