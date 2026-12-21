import { Redirect, router, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { Platform, Pressable, ScrollView, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import { findFolder, type Glyph, glyph, ON_FOLDER_COLOR, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { tempo, useReduceMotion } from "@/lib/motion";
import { space } from "@/lib/theme";

// The phones slide the page in themselves; Quick view has no page transition, so the page draws the same slide.
const SLIDES_ITSELF = Platform.OS === "web";
const SLIDE = 64;

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace("/");
}

const icons = {
  back: glyph("chevron.left", "arrow_back"),
  search: glyph("magnifyingglass", "search"),
};

function RoundButton({
  icon,
  label,
  onPress,
}: {
  icon: Glyph;
  label: string;
  onPress: () => void;
}) {
  const c = useSurface();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      className="active:opacity-60"
      onPress={() => {
        tick();
        onPress();
      }}
      style={{
        width: 46,
        height: 46,
        borderRadius: 23,
        backgroundColor: c.card,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <SymbolView name={icon} size={24} tintColor={c.text} />
    </Pressable>
  );
}

export default function FolderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const folder = findFolder(id);
  const insets = useSafeAreaInsets();
  const c = useSurface();
  const [filterId, setFilterId] = useState<string | undefined>(undefined);
  const reduceMotion = useReduceMotion();
  const slides = SLIDES_ITSELF && !reduceMotion;
  const shown = useSharedValue(slides ? 0 : 1);
  useEffect(() => {
    shown.value = withSpring(1, { dampingRatio: 1, duration: tempo.card });
  }, [shown]);
  const page = useAnimatedStyle(() => ({
    opacity: Math.min(1, shown.value * 2.5),
    transform: [{ translateX: (1 - shown.value) * SLIDE }],
  }));
  const leave = () => {
    if (!slides) return goBack();
    shown.value = withTiming(0, { duration: 140 }, () => {
      scheduleOnRN(goBack);
    });
  };

  // An unknown folder goes back to the app's opening.
  if (!folder) return <Redirect href="/" />;

  const filter = folder.filters.find((f) => f.id === filterId) ?? folder.filters[0];

  return (
    <View style={{ flex: 1, backgroundColor: c.page }}>
      <Animated.View style={[{ flex: 1 }, page]}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            ...readable,
            paddingTop: insets.top + space.stack,
            paddingBottom: insets.bottom + space.group,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              paddingHorizontal: space.margin,
            }}
          >
            <RoundButton icon={icons.back} label="Voltar" onPress={leave} />
            <RoundButton
              icon={icons.search}
              label="Pesquisar"
              onPress={() => router.navigate("/buscar")}
            />
          </View>

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: space.inset,
              paddingHorizontal: space.margin,
              marginTop: space.group,
            }}
          >
            <View
              style={{
                width: 64,
                height: 64,
                borderRadius: 20,
                backgroundColor: folder.tint,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <SymbolView name={folder.icon} size={34} tintColor={folder.color} />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                accessibilityRole="header"
                style={{ fontSize: 28, lineHeight: 34, fontWeight: "700", color: c.text }}
              >
                {folder.name}
              </Text>
              <Text style={{ fontSize: 15, color: c.muted, marginTop: space.inline }}>
                0 ficheiros
              </Text>
            </View>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            accessibilityRole="tablist"
            style={{ marginTop: space.group }}
            contentContainerStyle={{ paddingHorizontal: space.margin, gap: space.stack }}
          >
            {folder.filters.map((f) => {
              const selected = f.id === filter.id;
              return (
                <Pressable
                  key={f.id}
                  accessibilityRole="tab"
                  accessibilityLabel={f.label}
                  accessibilityState={{ selected }}
                  className="active:opacity-70"
                  onPress={() => {
                    tick();
                    setFilterId(f.id);
                  }}
                  style={{
                    minHeight: 44,
                    paddingHorizontal: space.inset,
                    borderRadius: 22,
                    backgroundColor: selected ? folder.color : c.card,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 15,
                      fontWeight: "600",
                      color: selected ? ON_FOLDER_COLOR : c.text,
                    }}
                  >
                    {f.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View
            style={{
              marginTop: space.inset,
              marginHorizontal: space.margin,
              backgroundColor: c.card,
              borderRadius: 22,
              paddingVertical: space.pause,
              paddingHorizontal: space.margin,
              alignItems: "center",
            }}
          >
            <View
              style={{
                width: 88,
                height: 88,
                borderRadius: 44,
                backgroundColor: folder.tint,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <SymbolView name={folder.icon} size={42} tintColor={folder.color} />
            </View>
            <Text
              style={{
                fontSize: 19,
                fontWeight: "700",
                color: c.text,
                textAlign: "center",
                marginTop: space.inset,
              }}
            >
              {filter.emptyTitle}
            </Text>
            <Text
              style={{
                fontSize: 15,
                lineHeight: 21,
                color: c.muted,
                textAlign: "center",
                marginTop: space.stack,
              }}
            >
              {folder.hint}
            </Text>
          </View>
        </ScrollView>
      </Animated.View>
    </View>
  );
}
