import { router } from "expo-router";
import { FlatList, Text, View } from "react-native";

import { EmptyState } from "@/components/native";
import { RowSeparator, StoryRow } from "@/components/StoryRow";
import { findStory, type Story } from "@/lib/content";
import { serif } from "@/lib/fonts";
import { useLibrary } from "@/lib/library";
import { useTabInsets } from "@/lib/tabInsets";
import { space } from "@/lib/theme";

export default function SavedScreen() {
  const insets = useTabInsets();
  const { saved } = useLibrary();
  const data = saved.map(findStory).filter((s): s is Story => s !== undefined);

  return (
    <FlatList
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top, paddingBottom: insets.bottom + space.group }}
      data={data}
      keyExtractor={(s) => s.id}
      renderItem={({ item }) => <StoryRow story={item} />}
      ItemSeparatorComponent={RowSeparator}
      ListHeaderComponent={
        <View className="px-margin pb-stack pt-stack">
          <Text accessibilityRole="header" className="text-foreground" style={{ fontFamily: serif, fontSize: 34, lineHeight: 40 }}>
            Salvos
          </Text>
        </View>
      }
      ListEmptyComponent={
        <EmptyState
          title="Nada salvo ainda"
          description="As matérias que você salvar para ler depois ficam aqui."
          action={{ label: "Ver as matérias de hoje", onPress: () => router.navigate("/") }}
        />
      }
    />
  );
}
