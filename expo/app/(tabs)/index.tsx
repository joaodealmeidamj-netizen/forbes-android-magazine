import { Image } from "expo-image";
import { router } from "expo-router";
import { type AndroidSymbol, SymbolView } from "expo-symbols";
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import type { SFSymbol } from "sf-symbols-typescript";

import { useToast } from "@/components/ui/Toast";
import { tick } from "@/lib/haptics";
import { useTabInsets } from "@/lib/tabInsets";
import { space, useAppColorScheme, useThemeColors } from "@/lib/theme";

const BLUE = "#1d6fe0";

const folders = [
  { id: "documentos", name: "Documentos" },
  { id: "fotografias", name: "Fotografias" },
  { id: "videos", name: "Vídeos" },
  { id: "musica", name: "Música" },
] as const;

type Glyph = { ios: SFSymbol; android: AndroidSymbol; web: AndroidSymbol };

const glyph = (ios: SFSymbol, md: AndroidSymbol): Glyph => ({ ios, android: md, web: md });

const icons = {
  menu: glyph("line.3.horizontal", "menu"),
  person: glyph("person", "person"),
  search: glyph("magnifyingglass", "search"),
  chevron: glyph("chevron.right", "chevron_right"),
};

const PURPLE = "#7f77dd";

const menuItems = [
  { id: "dispositivo", title: "No meu dispositivo", subtitle: "Ficheiros guardados localmente", icon: glyph("iphone", "smartphone") },
  { id: "cloud", title: "Omnia Cloud", subtitle: "Os teus ficheiros na nuvem", icon: glyph("cloud", "cloud") },
  { id: "transferencias", title: "Transferências", subtitle: "Ficheiros recebidos e descarregados", icon: glyph("arrow.down.to.line", "download") },
  { id: "externas", title: "Unidades externas", subtitle: "Dispositivos ligados", icon: glyph("externaldrive", "usb") },
] as const;

const kinds = {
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

function FilesMenu({ visible, top, onClose, onSelect }: { visible: boolean; top: number; onClose: () => void; onSelect: () => void }) {
  const c = useSurface();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable accessibilityLabel="Fechar menu" onPress={onClose} style={{ flex: 1, backgroundColor: "#00000055" }}>
        <View style={{ position: "absolute", top, left: space.inset, right: space.inset, backgroundColor: c.card, borderRadius: 26, paddingVertical: space.stack }}>
          {menuItems.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={item.title}
              onPress={() => {
                tick();
                onSelect();
              }}
              style={{ flexDirection: "row", alignItems: "center", gap: space.inset, paddingVertical: space.inset, paddingHorizontal: space.margin }}
            >
              <SymbolView name={item.icon} size={28} tintColor={PURPLE} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 18, fontWeight: "600", color: c.text }}>{item.title}</Text>
                <Text style={{ fontSize: 14, color: c.muted, marginTop: 2 }}>{item.subtitle}</Text>
              </View>
              <SymbolView name={icons.chevron} size={20} tintColor={c.muted} />
            </Pressable>
          ))}
        </View>
      </Pressable>
    </Modal>
  );
}

export default function HomeScreen() {
  const insets = useTabInsets();
  const colors = useThemeColors();
  const c = useSurface();
  const toast = useToast();
  const [menuOpen, setMenuOpen] = useState(false);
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
        <RoundButton icon={icons.menu} label="Menu" onPress={() => setMenuOpen(true)} />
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
        {folders.map((folder) => (
          <Pressable
            key={folder.id}
            accessibilityRole="button"
            accessibilityLabel={folder.name}
            onPress={openFiles}
            style={{ ...card, width: "48%", padding: space.inset }}
          >
            <IconTile kind={folder.id} size={50} />
            <Text style={{ fontSize: 16, fontWeight: "700", color: c.text, marginTop: space.item }}>{folder.name}</Text>
          </Pressable>
        ))}
      </View>

      <SectionTitle title="Recentes" link="Ver tudo" onPress={openFiles} />
      <View style={{ ...card, padding: space.group, alignItems: "center" }}>
        <Text style={{ fontSize: 15, color: c.muted }}>Ainda sem ficheiros</Text>
      </View>
      <FilesMenu
        visible={menuOpen}
        top={insets.top + space.stack + 46 + space.stack}
        onClose={() => setMenuOpen(false)}
        onSelect={() => {
          setMenuOpen(false);
          soon();
        }}
      />
    </ScrollView>
  );
}
