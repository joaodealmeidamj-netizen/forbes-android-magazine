import { Image } from "expo-image";
import { router } from "expo-router";
import { type AndroidSymbol, SymbolView } from "expo-symbols";
import { Pressable, ScrollView, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import type { SFSymbol } from "sf-symbols-typescript";

import { useToast } from "@/components/ui/Toast";
import { homeFolders, homeHighlight, homeRecents } from "@/lib/content";
import { tick } from "@/lib/haptics";
import { useTabInsets } from "@/lib/tabInsets";
import { space, useAppColorScheme, useThemeColors } from "@/lib/theme";

const BLUE = "#1d6fe0";

type Glyph = { ios: SFSymbol; android: AndroidSymbol; web: AndroidSymbol };

const glyph = (ios: SFSymbol, md: AndroidSymbol): Glyph => ({ ios, android: md, web: md });

const icons = {
  menu: glyph("line.3.horizontal", "menu"),
  person: glyph("person", "person"),
  search: glyph("magnifyingglass", "search"),
  more: glyph("ellipsis", "more_horiz"),
};

const kinds = {
  pdf: { icon: glyph("doc.text", "description"), color: "#d93a35", tint: "#d93a351f" },
  documentos: { icon: glyph("doc.text", "description"), color: "#1d6fe0", tint: "#1d6fe01f" },
  fotografias: { icon: glyph("photo", "image"), color: "#d9622b", tint: "#d9622b1f" },
  videos: { icon: glyph("video", "videocam"), color: "#17915a", tint: "#17915a1f" },
  musica: { icon: glyph("music.note", "music_note"), color: "#7a4bd6", tint: "#7a4bd61f" },
};

function useSurface() {
  const dark = useAppColorScheme() === "dark";
  const colors = useThemeColors();
  return {
    page: dark ? colors.background : "#f5f6f8",
    card: dark ? colors.card : "#ffffff",
    search: dark ? colors.input : "#e9ebef",
    text: colors.foreground,
    muted: colors.mutedForeground,
    line: colors.border,
  };
}

function RoundButton({ icon, label, onPress }: { icon: Glyph; label: string; onPress: () => void }) {
  const c = useSurface();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        tick();
        onPress();
      }}
      style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: c.card, alignItems: "center", justifyContent: "center" }}
    >
      <SymbolView name={icon} size={24} tintColor={c.text} />
    </Pressable>
  );
}

function IconTile({ kind, size }: { kind: keyof typeof kinds; size: number }) {
  const { icon, color, tint } = kinds[kind];
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.32, backgroundColor: tint, alignItems: "center", justifyContent: "center" }}>
      <SymbolView name={icon} size={size * 0.52} tintColor={color} />
    </View>
  );
}

function SectionTitle({ title, link, onPress }: { title: string; link: string; onPress: () => void }) {
  const c = useSurface();
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: space.margin, marginBottom: space.stack }}>
      <Text accessibilityRole="header" style={{ fontSize: 19, fontWeight: "700", color: c.text }}>
        {title}
      </Text>
      <Pressable accessibilityRole="link" onPress={onPress} hitSlop={12}>
        <Text style={{ fontSize: 14, fontWeight: "500", color: BLUE }}>{link}</Text>
      </Pressable>
    </View>
  );
}

// Placeholder drawing for the highlight until there is a real news photo.
function Skyline() {
  const buildings = [
    [14, 24, 48], [42, 18, 70], [64, 30, 40], [98, 20, 62], [122, 34, 46],
    [160, 22, 80], [186, 28, 52], [218, 20, 66], [268, 40, 110], [312, 30, 44],
  ];
  return (
    <View style={{ width: "100%", aspectRatio: 364 / 190 }}>
      <Svg width="100%" height="100%" viewBox="0 0 364 190">
        <Defs>
          <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#9cc9f2" />
            <Stop offset="1" stopColor="#fde6cd" />
          </LinearGradient>
        </Defs>
        <Rect width="364" height="190" fill="url(#sky)" />
        {buildings.map(([x, width, height]) => (
          <Rect key={x} x={x} y={150 - height} width={width} height={height} rx={2} fill="#33587f" />
        ))}
        <Rect y="148" width="364" height="42" fill="#3d8fc4" />
        <Path d="M0 190V172Q150 140 364 176V190Z" fill="#f0d6a8" />
      </Svg>
    </View>
  );
}

export default function HomeScreen() {
  const insets = useTabInsets();
  const colors = useThemeColors();
  const c = useSurface();
  const toast = useToast();
  const soon = () => toast.show({ message: "Em breve" });
  const openFiles = () => router.navigate("/ficheiros");
  const openDiscover = () => router.navigate("/buscar");
  const card = { backgroundColor: c.card, borderRadius: 22 };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.page }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingTop: insets.top + space.stack, paddingBottom: insets.bottom + space.group, paddingHorizontal: space.margin }}
    >
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <RoundButton icon={icons.menu} label="Menu" onPress={soon} />
        <Image
          source={require("../../assets/omnia-symbol.png")}
          accessibilityRole="header"
          accessibilityLabel="Omnia"
          contentFit="contain"
          tintColor={colors.foreground}
          style={{ width: 64, height: 60 }}
        />
        <RoundButton icon={icons.person} label="Perfil" onPress={() => router.navigate("/perfil")} />
      </View>

      <Pressable
        accessibilityRole="search"
        onPress={openDiscover}
        style={{ flexDirection: "row", alignItems: "center", gap: space.item, backgroundColor: c.search, borderRadius: 18, padding: space.inset, marginTop: space.inset }}
      >
        <SymbolView name={icons.search} size={20} tintColor={c.muted} />
        <Text style={{ fontSize: 15, color: c.muted }}>Pesquisar ficheiros e conteúdos</Text>
      </Pressable>

      <SectionTitle title="Pastas" link="Ver todas" onPress={openFiles} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: space.item }}>
        {homeFolders.map((folder) => (
          <Pressable
            key={folder.id}
            accessibilityRole="button"
            accessibilityLabel={`${folder.name}, ${folder.count}`}
            onPress={openFiles}
            style={{ ...card, width: "48%", padding: space.inset }}
          >
            <IconTile kind={folder.id} size={50} />
            <Text style={{ fontSize: 16, fontWeight: "700", color: c.text, marginTop: space.item }}>{folder.name}</Text>
            <Text style={{ fontSize: 13, color: c.muted, marginTop: space.inline }}>{folder.count}</Text>
          </Pressable>
        ))}
      </View>

      <SectionTitle title="Recentes" link="Ver tudo" onPress={openFiles} />
      <View style={card}>
        {homeRecents.map((file, i) => (
          <View
            key={file.id}
            style={{ flexDirection: "row", alignItems: "center", gap: space.item, paddingHorizontal: space.inset, paddingVertical: space.item, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}
          >
            <IconTile kind={file.kind} size={44} />
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: "500", color: c.text }}>{file.name}</Text>
              <Text style={{ fontSize: 13, color: c.muted }}>{file.detail}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={`Mais opções de ${file.name}`} onPress={soon} hitSlop={12}>
              <SymbolView name={icons.more} size={22} tintColor={c.muted} />
            </Pressable>
          </View>
        ))}
      </View>

      <SectionTitle title="Para descobrir" link="Ver tudo" onPress={openDiscover} />
      <Pressable accessibilityRole="button" onPress={openDiscover} style={{ ...card, overflow: "hidden" }}>
        <Skyline />
        <View style={{ padding: space.inset }}>
          <Text style={{ fontSize: 12, fontWeight: "700", color: BLUE, textTransform: "uppercase" }}>{homeHighlight.kicker}</Text>
          <Text style={{ fontSize: 19, lineHeight: 25, fontWeight: "700", color: c.text, marginTop: space.inline }}>{homeHighlight.title}</Text>
          <Text style={{ fontSize: 13, color: c.muted, marginTop: space.inline }}>{`${homeHighlight.readMinutes} min de leitura`}</Text>
        </View>
      </Pressable>
    </ScrollView>
  );
}
