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

import { FolderFiles, type Order } from "@/components/FolderFiles";
import { filterCount, useDevice } from "@/lib/device";
import { findFolder, type Glyph, glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { tempo, useReduceMotion } from "@/lib/motion";
import { showInfo, showPanel } from "@/lib/panel";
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
  const device = useDevice();
  const [filterId, setFilterId] = useState<string | undefined>(undefined);
  const [grid, setGrid] = useState(false);
  const [menu, setMenu] = useState(false);
  const [order, setOrder] = useState<Order>("recentes");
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

  // Only the filters that hold real files are offered: no "Álbuns" or "Capturas de ecrã" when the phone has none.
  // A filter that would list exactly what "all" already lists is no use either (only music: "Tudo" and "Música").
  const total = filterCount(device, folder.id, folder.filters[0].id);
  const filters = folder.filters.filter((f, i) => {
    if (i === 0) return true;
    const count = filterCount(device, folder.id, f.id);
    return count > 0 && count < total;
  });
  const filter = filters.find((f) => f.id === filterId) ?? filters[0];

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

        <View style={{ borderBottomWidth: 1, borderBottomColor: c.search, display: filters.length > 1 ? "flex" : "none" }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" contentContainerStyle={{ paddingHorizontal: space.stack }}>
            {filters.map((f) => {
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

        <FolderFiles
          folderId={folder.id}
          color={folder.color}
          emptyTitle={filter.emptyTitle}
          filterId={filter.id}
          grid={grid}
          order={order}
          bottom={insets.bottom}
        />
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
                  if (label === "Selecionar") return showInfo("selecionar");
                  showPanel({
                    icon: glyph("arrow.up.arrow.down", "swap_vert"),
                    title: "Ordenar por",
                    text: "A lista mostra os ficheiros reais do telefone pela ordem que escolheres.",
                    choices: [
                      { label: "Mais recentes", onPress: () => setOrder("recentes") },
                      { label: "Nome (A–Z)", onPress: () => setOrder("nome") },
                      { label: "Maiores primeiro", onPress: () => setOrder("tamanho") },
                    ],
                  });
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
