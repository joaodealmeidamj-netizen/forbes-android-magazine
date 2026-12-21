import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Pressable, ScrollView, Text, View } from "react-native";

import { FolderArt } from "@/components/FileArt";
import { useToast } from "@/components/ui/Toast";
import { folders, glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { useTabInsets } from "@/lib/tabInsets";
import { space, useAppColorScheme } from "@/lib/theme";

// The same folders as the Ficheiros page: same colors and symbols.
const art = {
  documentos: { color: "#2f86de", symbol: glyph("doc.text.fill", "description") },
  fotografias: { color: "#f0a020", symbol: glyph("photo.fill", "image") },
  videos: { color: "#e5484d", symbol: glyph("video.fill", "videocam") },
  musica: { color: "#8275e0", symbol: glyph("music.note", "music_note") },
} as const;

export default function NuvemScreen() {
  const insets = useTabInsets();
  const c = useSurface();
  const dark = useAppColorScheme() === "dark";
  const toast = useToast();
  const blue = dark ? "#74b0ff" : "#1d6fe0";
  const soon = () => {
    tick();
    toast.show({ message: "Em breve" });
  };
  const card = { backgroundColor: c.card, borderRadius: 22 } as const;
  const title = { fontSize: 19, fontWeight: "700", color: c.text, marginTop: space.group, marginBottom: space.item } as const;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.page }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingTop: insets.top + space.stack, paddingBottom: insets.bottom + space.group, paddingHorizontal: space.margin }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text accessibilityRole="header" style={{ fontSize: 24, fontWeight: "700", color: c.text }}>Nuvem</Text>
        <SymbolView name={glyph("cloud", "cloud")} size={28} tintColor={blue} />
      </View>

      <Text style={{ fontSize: 30, fontWeight: "700", color: c.text, marginTop: space.margin }}>Os teus ficheiros.</Text>
      <Text style={{ fontSize: 15, color: c.muted, marginTop: space.stack }}>Guardados e disponíveis em qualquer lugar.</Text>

      <View style={{ ...card, padding: space.margin, marginTop: space.margin }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text style={{ fontSize: 16, fontWeight: "700", color: c.text }}>Armazenamento</Text>
          <Text style={{ fontSize: 13, color: c.muted }}>0 B utilizados</Text>
        </View>
        <View style={{ height: 8, borderRadius: 4, backgroundColor: c.search, marginTop: space.inset }} />
      </View>

      <Text accessibilityRole="header" style={title}>Todos os ficheiros</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: space.item }}>
        {folders.map((folder) => (
          <Pressable
            key={folder.id}
            accessibilityRole="button"
            accessibilityLabel={folder.name}
            onPress={() => {
              tick();
              router.push({ pathname: "/pasta/[id]", params: { id: folder.id } });
            }}
            style={{ ...card, width: "48%", alignItems: "center", gap: space.stack, paddingVertical: space.inset }}
          >
            <FolderArt color={art[folder.id].color} symbol={art[folder.id].symbol} size={88} />
            <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: "600", color: c.text }}>{folder.name}</Text>
          </Pressable>
        ))}
      </View>

      <Text accessibilityRole="header" style={title}>Recentes</Text>
      <View style={{ ...card, alignItems: "center", padding: space.group }}>
        <SymbolView name={glyph("icloud.and.arrow.up", "cloud_upload")} size={40} tintColor={c.muted} />
        <Text style={{ fontSize: 15, color: c.muted, marginTop: space.item }}>Ainda sem ficheiros</Text>
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={soon}
        style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.stack, minHeight: 56, borderRadius: 28, backgroundColor: blue, marginTop: space.margin }}
      >
        <SymbolView name={glyph("square.and.arrow.up", "upload")} size={22} tintColor={dark ? "#0d0d0d" : "#ffffff"} />
        <Text style={{ fontSize: 16, fontWeight: "700", color: dark ? "#0d0d0d" : "#ffffff" }}>Carregar ficheiros</Text>
      </Pressable>
    </ScrollView>
  );
}
