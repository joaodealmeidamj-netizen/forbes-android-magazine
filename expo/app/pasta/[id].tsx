import { Redirect, router, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { Modal, Platform, Pressable, ScrollView, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import { findFolder, type Glyph, glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { tempo, useReduceMotion } from "@/lib/motion";
import { showInfo } from "@/lib/panel";
import { space } from "@/lib/theme";

// The phones slide the page in themselves; Quick view has no page transition, so the page draws the same slide.
const SLIDES_ITSELF = Platform.OS === "web";
const SLIDE = 64;

// Which reader opens the files of each folder.
const readerOf = { documentos: "documento", fotografias: "foto", videos: "video", musica: "musica" } as const;

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace("/");
}

const icons = {
  back: glyph("chevron.left", "arrow_back"),
  search: glyph("magnifyingglass", "search"),
  grid: glyph("square.grid.2x2", "grid_view"),
  list: glyph("list.bullet", "view_list"),
  more: glyph("ellipsis", "more_vert"),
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
  const [grid, setGrid] = useState(false);
  const [menu, setMenu] = useState(false);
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
    <View style={{ flex: 1, backgroundColor: c.card }}>
      <Animated.View style={[{ flex: 1, ...readable, paddingTop: insets.top }, page]}>
        <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: space.stack, minHeight: 64 }}>
          <RoundButton icon={icons.back} label="Voltar" onPress={leave} />
          <Text accessibilityRole="header" numberOfLines={1} style={{ flex: 1, marginLeft: space.stack, fontSize: 22, fontWeight: "600", color: c.text }}>
            {folder.name}
          </Text>
          <RoundButton icon={icons.search} label="Pesquisar" onPress={() => router.push("/pesquisa")} />
          <RoundButton icon={grid ? icons.list : icons.grid} label={grid ? "Ver em lista" : "Ver em grelha"} onPress={() => setGrid(!grid)} />
          <RoundButton icon={icons.more} label="Mais opções" onPress={() => setMenu(true)} />
        </View>

        <View style={{ borderBottomWidth: 1, borderBottomColor: c.search }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" contentContainerStyle={{ paddingHorizontal: space.stack }}>
            {folder.filters.map((f) => {
              const selected = f.id === filter.id;
              return (
                <Pressable
                  key={f.id}
                  accessibilityRole="tab"
                  accessibilityLabel={f.label}
                  accessibilityState={{ selected }}
                  onPress={() => {
                    tick();
                    setFilterId(f.id);
                  }}
                  style={{ minHeight: 52, paddingHorizontal: space.inset, justifyContent: "center" }}
                >
                  <Text style={{ fontSize: 15, fontWeight: "600", color: selected ? folder.color : c.muted }}>{f.label}</Text>
                  {selected ? <View style={{ position: "absolute", bottom: 0, left: space.inset, right: space.inset, height: 3, borderTopLeftRadius: 3, borderTopRightRadius: 3, backgroundColor: folder.color }} /> : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* No files are read yet, so there is nothing to list: one quiet line, no card. */}
        <ScrollView contentContainerStyle={{ flexGrow: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: space.margin, paddingBottom: insets.bottom + space.group }}>
          <Text style={{ fontSize: 16, color: c.muted, textAlign: "center" }}>{filter.emptyTitle}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              tick();
              router.push({ pathname: "/ver/[tipo]", params: { tipo: readerOf[folder.id] } });
            }}
            hitSlop={8}
            style={{ marginTop: space.item, minHeight: 44, justifyContent: "center" }}
          >
            <Text style={{ fontSize: 15, fontWeight: "600", color: folder.color }}>Ver o leitor de exemplo</Text>
          </Pressable>
        </ScrollView>
      </Animated.View>

      <Modal visible={menu} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setMenu(false)}>
        <Pressable accessibilityLabel="Fechar menu" onPress={() => setMenu(false)} style={{ flex: 1 }}>
          <View style={{ position: "absolute", top: insets.top + 56, right: space.inset, width: 220, backgroundColor: c.card, borderRadius: 16, borderWidth: 1, borderColor: c.search, paddingVertical: 8, elevation: 8 }}>
            {["Selecionar", "Ordenar"].map((label) => (
              <Pressable
                key={label}
                accessibilityRole="button"
                onPress={() => {
                  tick();
                  setMenu(false);
                  showInfo(label === "Ordenar" ? "ordenar" : "selecionar");
                }}
                style={{ minHeight: 48, justifyContent: "center", paddingHorizontal: space.inset }}
              >
                <Text style={{ fontSize: 16, color: c.text }}>{label}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}
