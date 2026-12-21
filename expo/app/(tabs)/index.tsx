import { Image } from "expo-image";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { FlatList, Pressable, ScrollView, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import { Kicker, RowSeparator, StoryRow } from "@/components/StoryRow";
import { Shelf } from "@/components/ui/Shelf";
import { ZoomLink } from "@/components/ui/ZoomLink";
import { rankings, type Section, sections, stories, timeAgo } from "@/lib/content";
import { serif } from "@/lib/fonts";
import { tick } from "@/lib/haptics";
import { useEntrance } from "@/lib/motion";
import { useTabInsets } from "@/lib/tabInsets";
import { space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

const today = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" }).format(new Date());

export default function TodayScreen() {
  const insets = useTabInsets();
  const enter = useEntrance("hoje");
  const colors = useThemeColors();
  const [section, setSection] = useState<Section | "Tudo">("Tudo");
  const [cover, ...rest] = stories;
  const list = useMemo(() => (section === "Tudo" ? rest : rest.filter((s) => s.section === section)), [section, rest]);

  const header = (
    <View>
      <Animated.View entering={enter(0)}>
        <View className="flex-row items-baseline justify-between px-margin pb-item pt-stack">
        <Image
          source={require("../../assets/omnia-logo.png")}
          accessibilityRole="header"
          accessibilityLabel="Omnia"
          contentFit="contain"
          tintColor={colors.foreground}
          style={{ width: 56, height: 57 }}
        />
        <Text className="text-[13px] text-muted-foreground">{today}</Text>
        </View>
      </Animated.View>

      {cover ? (
      <Animated.View entering={enter(1)}>
        <ZoomLink
          href={{ pathname: "/materia/[id]", params: { id: cover.id } }}
          accessibilityLabel={`Capa de hoje. ${cover.title}`}
        >
          <Image
            source={cover.image}
            contentFit="cover"
            contentPosition="top"
            transition={200}
            accessibilityIgnoresInvertColors
            style={{ width: "100%", aspectRatio: 1 }}
          />
          <View className="gap-stack px-margin pt-inset">
            <Kicker>{`Capa · ${cover.section}`}</Kicker>
            <Text className="text-foreground" style={{ fontFamily: serif, fontSize: 34, lineHeight: 40 }}>
              {cover.title}
            </Text>
            <Text className="text-[17px] leading-[24px] text-muted-foreground">{cover.deck}</Text>
            <Text className="text-[13px] text-muted-foreground">{`${cover.author}, ${timeAgo(cover.minutesAgo)}`}</Text>
          </View>
        </ZoomLink>
      </Animated.View>
      ) : null}

      <Animated.View entering={enter(2)} style={{ paddingTop: space.group, paddingBottom: space.stack }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: space.margin, gap: space.stack }}
          accessibilityRole="tablist"
        >
          {(["Tudo", ...sections] as const).map((s) => {
            const selected = s === section;
            return (
              <Pressable
                key={s}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                onPress={() => {
                  tick();
                  setSection(s);
                }}
                className="min-h-[44px] justify-center active:opacity-70"
              >
                <View className={cn("rounded-control px-inset py-stack", selected ? "bg-foreground" : "bg-muted")}>
                  <Text className={cn("text-[15px] font-semibold", selected ? "text-background" : "text-foreground")}>{s}</Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      </Animated.View>
    </View>
  );

  const footer = rankings.length === 0 ? undefined : (
    <View className="pt-pause">
      <Text accessibilityRole="header" className="px-margin pb-item text-foreground" style={{ fontFamily: serif, fontSize: 22, lineHeight: 28 }}>
        Listas
      </Text>
      <Shelf
        data={rankings}
        keyExtractor={(r) => r.id}
        itemWidth={260}
        accessibilityLabel="Listas"
        renderItem={(r) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${r.title}. Abrir lista`}
            onPress={() => router.navigate({ pathname: "/listas", params: { lista: r.id } })}
            className="min-h-[148px] justify-between rounded-hero bg-foreground p-inset active:opacity-80"
          >
            <Text className="text-background" style={{ fontFamily: serif, fontSize: 22, lineHeight: 28 }}>
              {r.title}
            </Text>
            <View className="gap-inline">
              <Text className="text-[15px] font-semibold text-background">{`1º ${r.entries[0].name}`}</Text>
              <Text className="text-[13px] text-background opacity-70">{r.entries[0].value}</Text>
            </View>
          </Pressable>
        )}
      />
    </View>
  );

  return (
    <FlatList
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + space.group }}
      data={list}
      keyExtractor={(s) => s.id}
      renderItem={({ item }) => <StoryRow story={item} />}
      ItemSeparatorComponent={RowSeparator}
      ListHeaderComponent={header}
      ListFooterComponent={footer}
      ListEmptyComponent={
        <Text className="px-margin pt-group text-[15px] text-muted-foreground">Nenhum conteúdo disponível.</Text>
      }
    />
  );
}
