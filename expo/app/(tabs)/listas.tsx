import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { FlatList, Text, View } from "react-native";

import { SegmentedControl } from "@/components/native";
import { rankings } from "@/lib/content";
import { serif } from "@/lib/fonts";
import { useTabInsets } from "@/lib/tabInsets";
import { space } from "@/lib/theme";

function initials(name: string) {
  const parts = name.split(" ");
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export default function RankingsScreen() {
  const insets = useTabInsets();
  const { lista } = useLocalSearchParams<{ lista?: string }>();
  const [id, setId] = useState(rankings[0]?.id ?? "");
  useEffect(() => {
    if (lista && rankings.some((r) => r.id === lista)) setId(lista);
  }, [lista]);
  const ranking = rankings.find((r) => r.id === id) ?? rankings[0];

  if (!ranking) {
    return (
      <View className="flex-1 bg-background px-margin" style={{ paddingTop: insets.top + space.group }}>
        <Text className="text-[15px] text-muted-foreground">Nenhum conteúdo disponível.</Text>
      </View>
    );
  }

  return (
    <FlatList
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + space.group }}
      data={ranking.entries}
      keyExtractor={(e) => e.name}
      ListHeaderComponent={
        <View className="gap-inset px-margin pb-item pt-stack">
          <Text accessibilityRole="header" className="text-foreground" style={{ fontFamily: serif, fontSize: 34, lineHeight: 40 }}>
            {ranking.title}
          </Text>
          <SegmentedControl options={rankings.map((r) => ({ label: r.short, value: r.id }))} value={id} onChange={setId} />
          <Text className="text-[13px] text-muted-foreground">{`${ranking.note}. Lista de exemplo.`}</Text>
        </View>
      }
      ItemSeparatorComponent={() => <View className="ml-[76px] h-hairline bg-border" />}
      renderItem={({ item, index }) => (
        <View
          accessible
          accessibilityLabel={`${index + 1}º, ${item.name}, ${item.detail}, ${item.value}`}
          className="min-h-[64px] flex-row items-center gap-item px-margin py-item"
        >
          <Text
            className={index === 0 ? "text-primary" : "text-foreground"}
            style={{ fontFamily: serif, fontSize: 28, lineHeight: 34, width: 32, fontVariant: ["tabular-nums"] }}
          >
            {index + 1}
          </Text>
          <View className="h-[44px] w-[44px] items-center justify-center rounded-full bg-muted">
            <Text className="text-[15px] font-semibold text-foreground">{initials(item.name)}</Text>
          </View>
          <View className="flex-1">
            <Text className="text-[17px] font-semibold text-foreground">{item.name}</Text>
            <Text className="text-[15px] text-muted-foreground">{item.detail}</Text>
          </View>
          <Text className="text-[17px] font-semibold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
            {item.value}
          </Text>
        </View>
      )}
    />
  );
}
