import { Image } from "expo-image";
import { Redirect, Stack, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { Platform, ScrollView, Share, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HeaderActions } from "@/components/native";
import { Kicker, StoryRow } from "@/components/StoryRow";
import { useToast } from "@/components/ui/Toast";
import { ZoomTarget } from "@/components/ui/ZoomLink";
import { findStory, stories, timeAgo } from "@/lib/content";
import { serif } from "@/lib/fonts";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { markRead, toggleSaved, useLibrary } from "@/lib/library";
import { useOpenedDirectly } from "@/lib/openedDirectly";
import { space, useThemeColors } from "@/lib/theme";

export default function StoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const story = findStory(id);
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { saved, read } = useLibrary();
  const openedDirectly = useOpenedDirectly();

  useEffect(() => {
    if (story) markRead(story.id);
  }, [story]);

  const screen = (
    <Stack.Screen
      options={{
        headerShown: true,
        title: "",
        headerBackButtonDisplayMode: "minimal",
        headerShadowVisible: false,
        headerTintColor: c.foreground,
        headerStyle: Platform.OS === "web" ? { backgroundColor: c.background } : undefined,
        contentStyle: { backgroundColor: c.background },
      }}
    />
  );

  // A missing story opened with nothing behind it has no way back: open the app normally instead.
  if (!story && openedDirectly) return <Redirect href="/" />;

  if (!story) {
    return (
      <View className="flex-1 items-center justify-center bg-background px-margin">
        {screen}
        <Text className="text-center text-[17px] text-muted-foreground">Esta matéria não está mais disponível.</Text>
      </View>
    );
  }

  const isSaved = saved.includes(story.id);
  const next = stories.find((s) => s.id !== story.id && !read.includes(s.id)) ?? stories.find((s) => s.id !== story.id);

  const save = () => {
    tick();
    const now = toggleSaved(story.id);
    toast.show({
      message: now ? "Matéria salva" : "Removida dos salvos",
      action: { label: "Desfazer", onPress: () => toggleSaved(story.id) },
    });
  };

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingBottom: insets.bottom + space.group }}
    >
      {screen}
      <HeaderActions
        actions={[
          {
            icon: isSaved ? "bookmark.fill" : "bookmark",
            label: isSaved ? "Remover dos salvos" : "Salvar",
            onPress: save,
          },
          {
            icon: "square.and.arrow.up",
            label: "Compartilhar",
            onPress: () => {
              Share.share({ message: `${story.title} — Starbook` }).catch(() => {});
            },
          },
        ]}
      />
      <ZoomTarget transparentHeader={false}>
        <Image
          source={story.image}
          contentFit="cover"
          contentPosition="top"
          accessibilityIgnoresInvertColors
          style={{ width: "100%", aspectRatio: 4 / 3 }}
        />
      </ZoomTarget>

      <View style={readable} className="gap-item px-margin pt-margin">
        <Kicker>{story.section}</Kicker>
        <Text accessibilityRole="header" className="text-foreground" style={{ fontFamily: serif, fontSize: 34, lineHeight: 40 }}>
          {story.title}
        </Text>
        <Text className="text-[17px] leading-[24px] text-muted-foreground">{story.deck}</Text>
        <View>
          <Text className="text-[15px] font-semibold text-foreground">{story.author}</Text>
          <Text className="text-[13px] text-muted-foreground">{`${timeAgo(story.minutesAgo)}, ${story.readMinutes} min de leitura`}</Text>
        </View>
      </View>

      <View style={readable} className="gap-inset px-margin pt-group">
        {story.body.map((paragraph) => (
          <Text key={paragraph} className="text-[17px] leading-[27px] text-foreground">
            {paragraph}
          </Text>
        ))}
      </View>

      <View style={readable} className="items-center gap-inline px-margin pt-pause">
        <Text className="text-primary" style={{ fontFamily: serif, fontSize: 28, lineHeight: 34 }}>
          Starbook
        </Text>
        <Text className="text-[13px] text-muted-foreground">Fim da matéria</Text>
      </View>

      {next ? (
        <View style={readable} className="pt-pause">
          <Text accessibilityRole="header" className="px-margin text-foreground" style={{ fontFamily: serif, fontSize: 22, lineHeight: 28 }}>
            A seguir
          </Text>
          <StoryRow story={next} />
        </View>
      ) : null}
    </ScrollView>
  );
}
