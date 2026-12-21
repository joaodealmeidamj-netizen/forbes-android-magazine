import { Image } from "expo-image";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";

import { useToast } from "@/components/ui/Toast";
import { type Folder, folders, type Glyph, glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { useTabInsets } from "@/lib/tabInsets";
import { space, useThemeColors } from "@/lib/theme";

const BLUE = "#1d6fe0";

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

function IconTile({ folder, size }: { folder: Folder; size: number }) {
  const { icon, color, tint } = folder;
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

function FilesMenu({ visible, top, onClose, onSelect }: { visible: boolean; top: number; onClose: () => void; onSelect: (id: string) => void }) {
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
                onSelect(item.id);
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
        onPress={() => router.push("/pesquisa")}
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
            onPress={() => router.push({ pathname: "/pasta/[id]", params: { id: folder.id } })}
            style={{ ...card, width: "48%", padding: space.inset }}
          >
            <IconTile folder={folder} size={50} />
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
        onSelect={(id) => {
          setMenuOpen(false);
          if (id === "dispositivo") openFiles();
          else if (id === "externas") router.push("/unidades");
          else if (id === "cloud") router.navigate("/nuvem");
          else soon();
        }}
      />
    </ScrollView>
  );
}
