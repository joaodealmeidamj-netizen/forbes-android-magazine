import { router, useLocalSearchParams } from "expo-router";
import * as Sharing from "expo-sharing";
import { SymbolView } from "expo-symbols";
import { FlatList, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FolderArt } from "@/components/FileArt";
import { shortDate, sizeText } from "@/lib/device";
import { type Glyph, glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { showPanel } from "@/lib/panel";
import { type StorageEntry, useDirectory } from "@/lib/storage";
import { space } from "@/lib/theme";

const BACK = glyph("chevron.left", "arrow_back");

type Look = { color: string; symbol: Glyph; reader?: "foto" | "video" | "musica" };

function lookOf(entry: StorageEntry): Look {
  const mime = entry.mime ?? "";
  if (mime.startsWith("image/")) return { color: "#f0a020", symbol: glyph("photo.fill", "image"), reader: "foto" };
  if (mime.startsWith("video/")) return { color: "#e5484d", symbol: glyph("video.fill", "videocam"), reader: "video" };
  if (mime.startsWith("audio/")) return { color: "#8275e0", symbol: glyph("music.note", "music_note"), reader: "musica" };
  if (mime === "application/pdf" || mime.startsWith("text/") || mime.includes("document") || mime.includes("sheet") || mime.includes("presentation")) {
    return { color: "#2f86de", symbol: glyph("doc.text.fill", "description") };
  }
  return { color: "#8b93a1", symbol: glyph("doc.fill", "insert_drive_file") };
}

/** A real folder of the phone: what is listed here is what the phone's own file manager shows. */
export default function ExplorarScreen() {
  const { path, title } = useLocalSearchParams<{ path: string; title?: string }>();
  const c = useSurface();
  const insets = useSafeAreaInsets();
  const { entries, error } = useDirectory(path);

  const open = (entry: StorageEntry) => {
    tick();
    if (entry.isDirectory) {
      router.push({ pathname: "/explorar", params: { path: entry.path, title: entry.name } });
      return;
    }
    const uri = `file://${entry.path}`;
    const { reader } = lookOf(entry);
    if (reader) {
      router.push({ pathname: "/ver/[tipo]", params: { tipo: reader, uri, name: entry.name, date: shortDate(entry.modified) } });
      return;
    }
    Sharing.shareAsync(uri, { mimeType: entry.mime ?? undefined, dialogTitle: entry.name }).catch(() =>
      showPanel({
        icon: glyph("doc.text.fill", "description"),
        title: "Não foi possível abrir",
        text: "Este tipo de ficheiro ainda não abre a partir da Omnia. Abrir e partilhar qualquer ficheiro chega na próxima fase.",
      }),
    );
  };

  const round = { width: 46, height: 46, borderRadius: 23, backgroundColor: c.search, alignItems: "center", justifyContent: "center" } as const;

  return (
    <View style={{ flex: 1, backgroundColor: c.card }}>
      <FlatList
        data={entries ?? []}
        keyExtractor={(e) => e.path}
        contentContainerStyle={{ paddingTop: insets.top + space.stack, paddingBottom: insets.bottom + space.group, paddingHorizontal: space.margin }}
        ListHeaderComponent={
          <View style={{ marginBottom: space.stack }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Voltar"
              onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
              style={round}
            >
              <SymbolView name={BACK} size={24} tintColor={c.text} />
            </Pressable>
            <Text accessibilityRole="header" numberOfLines={1} style={{ fontSize: 30, fontWeight: "700", color: c.text, marginTop: space.stack }}>
              {title ?? path}
            </Text>
            <Text numberOfLines={1} style={{ fontSize: 13, color: c.muted, marginTop: 2 }}>
              {path}
            </Text>
          </View>
        }
        ListEmptyComponent={
          entries === null && !error ? undefined : (
            <Text style={{ fontSize: 16, color: c.muted, textAlign: "center", paddingVertical: space.pause }}>{error ?? "Pasta vazia"}</Text>
          )
        }
        renderItem={({ item }) => {
          const look = lookOf(item);
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.name}
              onPress={() => open(item)}
              style={{ flexDirection: "row", alignItems: "center", gap: space.inset, minHeight: 60 }}
            >
              {item.isDirectory ? (
                <FolderArt color="#5b8def" symbol={glyph("folder.fill", "folder")} size={46} />
              ) : (
                <View style={{ width: 46, height: 46, borderRadius: 12, backgroundColor: `${look.color}26`, alignItems: "center", justifyContent: "center" }}>
                  <SymbolView name={look.symbol} size={22} tintColor={look.color} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: "500", color: c.text }}>
                  {item.name}
                </Text>
                <Text numberOfLines={1} style={{ fontSize: 13, color: c.muted, marginTop: 2 }}>
                  {item.isDirectory
                    ? `${item.items ?? 0} ${item.items === 1 ? "item" : "itens"} · ${shortDate(item.modified)}`
                    : `${sizeText(item.size)} · ${shortDate(item.modified)}`}
                </Text>
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}
