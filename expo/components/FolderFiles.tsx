import { Image } from "expo-image";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { FlatList, Linking, Pressable, Text, useWindowDimensions, View } from "react-native";

import { clock, importDocuments, type MediaFile, removeDocument, requestAccess, shortDate, sizeText, useDevice } from "@/lib/device";
import { type FolderId, glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { showPanel } from "@/lib/panel";
import { space } from "@/lib/theme";

type Row = { id: string; name: string; uri: string; subtitle: string; media?: MediaFile };

const symbols = {
  documentos: glyph("doc.text.fill", "description"),
  fotografias: glyph("photo.fill", "image"),
  videos: glyph("video.fill", "videocam"),
  musica: glyph("music.note", "music_note"),
} as const;

const readerOf = { documentos: "documento", fotografias: "foto", videos: "video", musica: "musica" } as const;

/** What a folder page lists: the phone's own files, once Android has allowed it. */
export function FolderFiles({
  folderId,
  color,
  emptyTitle,
  first,
  grid,
  bottom,
}: {
  folderId: FolderId;
  color: string;
  /** What to say when nothing is listed. */
  emptyTitle: string;
  /** Only the first filter ("Todos") lists the files; the others still need the file kinds, which are not read yet. */
  first: boolean;
  grid: boolean;
  bottom: number;
}) {
  const c = useSurface();
  const device = useDevice();
  const { width } = useWindowDimensions();

  const rows: Row[] = (() => {
    if (folderId === "documentos") {
      return device.documents.map((d) => ({ id: d.id, name: d.name, uri: d.uri, subtitle: `${sizeText(d.size)} · ${shortDate(d.addedAt)}` }));
    }
    const list = folderId === "fotografias" ? device.photos : folderId === "videos" ? device.videos : device.music;
    return list.map((m) => ({
      id: m.id,
      name: m.name,
      uri: m.uri,
      media: m,
      subtitle: folderId === "fotografias" ? shortDate(m.createdAt) : `${clock(m.duration)} · ${shortDate(m.createdAt)}`,
    }));
  })();

  const isMedia = folderId !== "documentos";
  const columns = grid && (folderId === "fotografias" || folderId === "videos") ? 3 : 1;
  const cell = (width - space.margin * 2 - 4 * 2) / 3;

  const open = (row: Row) => {
    tick();
    if (folderId === "documentos") {
      return showPanel({
        icon: symbols.documentos,
        title: row.name,
        text: `${row.subtitle}. O leitor de documentos ainda não abre este tipo de ficheiro.`,
        choices: [{ label: "Eliminar da Omnia", danger: true, onPress: () => removeDocument(row.id) }],
      });
    }
    router.push({ pathname: "/ver/[tipo]", params: { tipo: readerOf[folderId], uri: row.uri, name: row.name, date: row.media ? shortDate(row.media.createdAt) : "" } });
  };

  const message = (text: string, action?: { label: string; onPress: () => void }) => (
    <View style={{ alignItems: "center", paddingTop: space.pause, paddingHorizontal: space.margin }}>
      <Text style={{ fontSize: 16, color: c.muted, textAlign: "center" }}>{text}</Text>
      {action ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            tick();
            action.onPress();
          }}
          style={{ marginTop: space.inset, minHeight: 48, paddingHorizontal: space.margin, borderRadius: 24, backgroundColor: color, justifyContent: "center" }}
        >
          <Text style={{ fontSize: 15, fontWeight: "700", color: "#ffffff" }}>{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );

  let empty: React.ReactElement;
  if (!first) empty = message(emptyTitle);
  else if (isMedia && device.access === "unknown") empty = message("Para ver os teus ficheiros, a Omnia precisa de acesso ao telefone.", { label: "Permitir acesso", onPress: requestAccess });
  else if (isMedia && device.access === "denied") {
    empty = message("O acesso aos ficheiros está desligado. Liga-o nas definições da Omnia.", { label: "Abrir definições", onPress: () => Linking.openSettings() });
  } else if (isMedia && device.access === "unavailable") empty = message("Os ficheiros do telefone só se veem na aplicação instalada.");
  else if (device.loading) empty = message("A procurar…");
  else empty = message(emptyTitle);

  const header =
    folderId === "documentos" ? (
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          tick();
          importDocuments().catch(() => {});
        }}
        style={{ flexDirection: "row", alignItems: "center", gap: space.item, minHeight: 60 }}
      >
        <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: color + "22", alignItems: "center", justifyContent: "center" }}>
          <SymbolView name={glyph("plus", "add")} size={22} tintColor={color} />
        </View>
        <Text style={{ fontSize: 16, fontWeight: "600", color }}>Importar documento</Text>
      </Pressable>
    ) : null;

  return (
    <FlatList
      key={columns}
      data={first ? rows : []}
      numColumns={columns}
      keyExtractor={(row) => row.id}
      ListHeaderComponent={header ?? undefined}
      ListEmptyComponent={empty}
      initialNumToRender={24}
      windowSize={7}
      contentContainerStyle={{ paddingHorizontal: space.margin, paddingTop: space.stack, paddingBottom: bottom + space.group }}
      columnWrapperStyle={columns > 1 ? { gap: 4 } : undefined}
      renderItem={({ item }) =>
        columns > 1 ? (
          <Pressable accessibilityRole="button" accessibilityLabel={item.name} onPress={() => open(item)} style={{ width: cell, height: cell, marginBottom: 4 }}>
            <Image source={{ uri: item.uri }} contentFit="cover" style={{ width: "100%", height: "100%", backgroundColor: c.search }} />
            {folderId === "videos" && item.media ? (
              <Text style={{ position: "absolute", right: 6, bottom: 6, fontSize: 11, color: "#ffffff", backgroundColor: "#000000a0", paddingHorizontal: 6, borderRadius: 6 }}>{clock(item.media.duration)}</Text>
            ) : null}
          </Pressable>
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel={item.name} onPress={() => open(item)} style={{ flexDirection: "row", alignItems: "center", gap: space.item, minHeight: 68 }}>
            {item.media && folderId !== "musica" ? (
              <Image source={{ uri: item.uri }} contentFit="cover" style={{ width: 52, height: 52, borderRadius: 12, backgroundColor: c.search }} />
            ) : (
              <View style={{ width: 52, height: 52, borderRadius: 14, backgroundColor: color + "22", alignItems: "center", justifyContent: "center" }}>
                <SymbolView name={symbols[folderId]} size={26} tintColor={color} />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: "500", color: c.text }}>{item.name}</Text>
              <Text numberOfLines={1} style={{ fontSize: 13, color: c.muted, marginTop: 2 }}>{item.subtitle}</Text>
            </View>
          </Pressable>
        )
      }
    />
  );
}
