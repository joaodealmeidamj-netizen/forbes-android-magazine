import { SymbolView } from "expo-symbols";
import Animated from "react-native-reanimated";
import { FlatList, Linking, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";

import { rowFx } from "@/lib/rowFx";
import { useCloud } from "@/lib/cloud";
import { clock, documentSubtitle, importDocuments, type MediaFile, requestAccess, sizeText, subtitleOf, useDevice } from "@/lib/device";
import { type FolderId, glyph, useSurface } from "@/lib/folders";
import { showFileMenu } from "@/lib/fileMenu";
import { tick } from "@/lib/haptics";
import { showPanel } from "@/lib/panel";
import { mediaLibrary, useStorageAccess } from "@/lib/storage";
import { space } from "@/lib/theme";

import { FolderArt } from "./FileArt";
import { Loading } from "./Loading";
import { openFile } from "./openFile";
import { Thumb } from "./Thumb";

export type Order = "recentes" | "nome" | "tamanho";

/** What the page shows: the start (a sample and the albums), every file, or the files of one album. */
export type FolderView = { mode: "home" } | { mode: "all" } | { mode: "album"; path: string; name: string };

const NOUNS = { fotografias: ["imagem", "imagens"], videos: ["vídeo", "vídeos"], musica: ["música", "músicas"], documentos: ["ficheiro", "ficheiros"] } as const;

type Row = { size: number; at: number; id: string; name: string; uri: string; path: string | null; subtitle: string; media?: MediaFile; mime?: string; category?: MediaFile["category"] };

const symbols = {
  documentos: glyph("doc.text.fill", "description"),
  fotografias: glyph("photo.fill", "image"),
  videos: glyph("video.fill", "videocam"),
  musica: glyph("music.note", "music_note"),
} as const;

/** What a folder page lists: the phone's own files, once Android has allowed it. */
export function FolderFiles({
  folderId,
  color,
  emptyTitle,
  view,
  onView,
  grid,
  order = "recentes",
  bottom,
}: {
  folderId: FolderId;
  color: string;
  /** What to say when nothing is listed. */
  emptyTitle: string;
  view: FolderView;
  onView: (view: FolderView) => void;
  grid: boolean;
  order?: Order;
  bottom: number;
}) {
  const c = useSurface();
  const device = useDevice();
  const { width } = useWindowDimensions();

  const storage = useStorageAccess();
  const { folders: cloudFolders } = useCloud();

  const allRows: Row[] = (() => {
    if (folderId === "documentos") {
      return device.documents.map((d): Row => ({ id: d.id, name: d.name, uri: d.uri, path: d.path, size: d.size, at: d.addedAt, subtitle: documentSubtitle(d), mime: d.mime }));
    }
    const list = folderId === "fotografias" ? device.photos : folderId === "videos" ? device.videos : device.music;
    return list.map((m): Row => ({
      id: m.id,
      name: folderId === "musica" ? (m.title ?? m.name) : m.name,
      uri: m.uri,
      path: m.path,
      media: m,
      size: m.size,
      at: m.createdAt,
      category: m.category,
      subtitle: subtitleOf(folderId, m),
    }));
  })().sort((a, b) => (order === "nome" ? a.name.localeCompare(b.name, "pt", { sensitivity: "base" }) : order === "tamanho" ? b.size - a.size : b.at - a.at));

  const parentOf = (path: string | null) => (path && path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : null);
  // The phone's own folders that hold this kind of file (the albums), the most recently used first: "Camera", "Screenshots"…
  const groups = (() => {
    type Group = { path: string; name: string; count: number; size: number; at: number; cover?: MediaFile };
    const map = new Map<string, Group>();
    for (const row of allRows) {
      const parent = parentOf(row.path);
      if (!parent) continue;
      const g = map.get(parent) ?? { path: parent, name: parent.slice(parent.lastIndexOf("/") + 1) || parent, count: 0, size: 0, at: 0 };
      g.count += 1;
      g.size += row.size;
      if (row.at >= g.at) {
        g.at = row.at;
        g.cover = row.media ?? g.cover;
      }
      map.set(parent, g);
    }
    return [...map.values()].sort((a, b) => b.at - a.at);
  })();
  const rows = view.mode === "album" ? allRows.filter((r) => parentOf(r.path) === view.path) : allRows;
  const noun = (n: number) => NOUNS[folderId][n === 1 ? 0 : 1];

  const isMedia = folderId !== "documentos";
  const columns = grid && (folderId === "fotografias" || folderId === "videos") ? 3 : 1;
  const cell = (width - space.margin * 2 - 4 * 2) / 3;

  const open = (row: Row) => openFile({ kind: folderId, id: row.id, name: row.name, uri: row.uri, path: row.path, subtitle: row.subtitle, mime: row.mime });

  const openLabel = folderId === "fotografias" ? "Ver" : folderId === "documentos" ? "Abrir" : "Reproduzir";
  // The options of one file: all of them act on the real file.
  const menu = (row: Row) => {
    tick();
    showFileMenu(
      {
        name: row.media?.name ?? row.name,
        path: row.path,
        mime: row.mime ?? row.media?.mime,
        size: row.size,
        at: row.at,
        width: row.media?.width || undefined,
        height: row.media?.height || undefined,
        duration: row.media?.duration || undefined,
        artist: row.media?.artist,
        album: row.media?.album,
      },
      openLabel,
      () => open(row),
      cloudFolders,
    );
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
  const needsAllFiles = folderId === "documentos" && mediaLibrary !== null;
  if (needsAllFiles && device.documentsAccess === "denied") {
    empty = message("Para ver os documentos do telefone, a Omnia precisa do acesso a todos os ficheiros.", { label: "Permitir acesso", onPress: storage.request });
  } else if (isMedia && device.access === "unknown") empty = message("Para ver os teus ficheiros, a Omnia precisa de acesso ao telefone.", { label: "Permitir acesso", onPress: requestAccess });
  else if (isMedia && device.access === "denied") {
    empty = message("O acesso aos ficheiros está desligado. Liga-o nas definições da Omnia.", { label: "Abrir definições", onPress: () => Linking.openSettings() });
  } else if (isMedia && device.access === "unavailable") empty = message("Os ficheiros do telefone só se veem na aplicação instalada.");
  else if (device.loading) empty = <Loading label="A procurar ficheiros…" />;
  else empty = message(emptyTitle);

  const albumsTitle = folderId === "fotografias" || folderId === "videos" ? "Álbuns" : "Pastas";
  const allTitle = folderId === "videos" || folderId === "documentos" ? "Todos" : "Todas";

  // The options of one album: both act on the real folder.
  const albumMenu = (g: (typeof groups)[number]) => {
    tick();
    showPanel({
      icon: glyph("folder", "folder"),
      title: g.name,
      text: `${g.count} ${noun(g.count)} · ${sizeText(g.size)}`,
      choices: [
        { label: "Abrir", onPress: () => onView({ mode: "album", path: g.path, name: g.name }) },
        {
          label: "Detalhes",
          onPress: () => showPanel({ icon: glyph("info.circle", "info"), title: g.name, text: [`${g.count} ${noun(g.count)}`, `Tamanho: ${sizeText(g.size)}`, `Local: ${g.path}`].join("\n") }),
        },
      ],
    });
  };

  const sectionTitle = (title: string, more?: () => void) => (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.margin, paddingTop: space.margin, paddingBottom: space.stack }}>
      <Text accessibilityRole="header" style={{ fontSize: 18, fontWeight: "700", color: c.text }}>{title}</Text>
      {more ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Ver ${allTitle.toLowerCase()}`} onPress={() => { tick(); more(); }} hitSlop={10} style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
          <Text style={{ fontSize: 15, color: c.muted }}>Mais</Text>
          <SymbolView name={glyph("chevron.right", "chevron_right")} size={16} tintColor={c.muted} />
        </Pressable>
      ) : null}
    </View>
  );

  // The start: a sample of the newest files, then the phone's own folders. Only what really exists.
  const start = () => {
    const sample = allRows.slice(0, isMedia ? 8 : 3);
    const gap = 2;
    const side = (width - gap * 3) / 4;
    return (
      <ScrollView contentContainerStyle={{ paddingBottom: bottom + space.group }}>
        {sectionTitle(allTitle, () => onView({ mode: "all" }))}
        {isMedia ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap }}>
            {sample.map((item) => (
              <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.name} accessibilityHint="Toca sem soltar para ver as opções" onPress={() => open(item)} onLongPress={() => menu(item)} style={{ width: side, height: side }}>
                <Thumb
                  file={item.media!}
                  kind={folderId === "videos" ? "videos" : folderId === "musica" ? "audio" : "photos"}
                  size={192}
                  style={{ width: side, height: side, backgroundColor: c.search }}
                  fallback={
                    <View style={{ width: side, height: side, backgroundColor: color + "22", alignItems: "center", justifyContent: "center" }}>
                      <SymbolView name={symbols[folderId]} size={side * 0.4} tintColor={color} />
                    </View>
                  }
                />
                {folderId === "videos" && item.media ? (
                  <Text style={{ position: "absolute", right: 4, bottom: 4, fontSize: 11, color: "#ffffff", backgroundColor: "#000000a0", paddingHorizontal: 5, borderRadius: 6 }}>{clock(item.media.duration)}</Text>
                ) : null}
              </Pressable>
            ))}
          </View>
        ) : (
          <View style={{ paddingHorizontal: space.margin }}>
            {sample.map((item) => (
              <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.name} onPress={() => open(item)} onLongPress={() => menu(item)} style={{ flexDirection: "row", alignItems: "center", gap: space.item, minHeight: 64 }}>
                <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: color + "22", alignItems: "center", justifyContent: "center" }}>
                  <SymbolView name={symbols[folderId]} size={24} tintColor={color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: "500", color: c.text }}>{item.name}</Text>
                  <Text numberOfLines={1} style={{ fontSize: 13, color: c.muted, marginTop: 2 }}>{item.subtitle}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}

        {groups.length > 0 ? sectionTitle(albumsTitle) : null}
        <View style={{ paddingHorizontal: space.margin }}>
          {groups.map((g) => (
            <Pressable
              key={g.path}
              accessibilityRole="button"
              accessibilityLabel={`${albumsTitle === "Álbuns" ? "Álbum" : "Pasta"} ${g.name}`}
              onPress={() => {
                tick();
                onView({ mode: "album", path: g.path, name: g.name });
              }}
              style={{ flexDirection: "row", alignItems: "center", gap: space.margin, minHeight: 84 }}
            >
              {isMedia && g.cover ? (
                <Thumb
                  file={g.cover}
                  kind={folderId === "videos" ? "videos" : folderId === "musica" ? "audio" : "photos"}
                  size={192}
                  style={{ width: 72, height: 72, borderRadius: 16, backgroundColor: c.search }}
                  fallback={
                    <View style={{ width: 72, height: 72, borderRadius: 16, backgroundColor: color + "22", alignItems: "center", justifyContent: "center" }}>
                      <SymbolView name={symbols[folderId]} size={30} tintColor={color} />
                    </View>
                  }
                />
              ) : (
                <FolderArt color={color} size={72} symbol={symbols[folderId]} />
              )}
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={{ fontSize: 18, fontWeight: "500", color: c.text }}>{g.name}</Text>
                <Text numberOfLines={1} style={{ fontSize: 14, color: c.muted, marginTop: 3 }}>{sizeText(g.size)}  {g.count} {noun(g.count)}</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={`Opções de ${g.name}`} onPress={() => albumMenu(g)} hitSlop={8} style={{ padding: space.item }}>
                <SymbolView name={glyph("ellipsis", "more_vert")} size={22} tintColor={c.text} />
              </Pressable>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    );
  };

  const header =
    folderId === "documentos" && !mediaLibrary ? (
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

  if (view.mode === "home" && allRows.length > 0 && !header) return start();

  return (
    <FlatList
      key={columns}
      data={rows}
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
          <Animated.View {...rowFx} style={{ width: cell, height: cell, marginBottom: 4 }}>
<Pressable accessibilityRole="button" accessibilityLabel={item.name} accessibilityHint="Toca sem soltar para ver as opções" onPress={() => open(item)} onLongPress={() => menu(item)} style={{ width: "100%", height: "100%" }}>
            <Thumb file={item.media!} kind={folderId === "videos" ? "videos" : "photos"} size={256} style={{ width: "100%", height: "100%", backgroundColor: c.search }} fallback={<View style={{ width: "100%", height: "100%", backgroundColor: c.search }} />} />
            {folderId === "videos" && item.media ? (
              <Text style={{ position: "absolute", right: 6, bottom: 6, fontSize: 11, color: "#ffffff", backgroundColor: "#000000a0", paddingHorizontal: 6, borderRadius: 6 }}>{clock(item.media.duration)}</Text>
            ) : null}
          </Pressable>
</Animated.View>
        ) : (
          <Animated.View {...rowFx}>
<Pressable accessibilityRole="button" accessibilityLabel={item.name} onPress={() => open(item)} onLongPress={() => menu(item)} style={{ flexDirection: "row", alignItems: "center", gap: space.item, minHeight: 68 }}>
            {item.media ? (
              <Thumb
                file={item.media}
                kind={folderId === "fotografias" ? "photos" : folderId === "videos" ? "videos" : "audio"}
                size={128}
                style={{ width: 52, height: 52, borderRadius: folderId === "musica" ? 14 : 12, backgroundColor: c.search }}
                fallback={
                  <View style={{ width: 52, height: 52, borderRadius: 14, backgroundColor: color + "22", alignItems: "center", justifyContent: "center" }}>
                    <SymbolView name={symbols[folderId]} size={26} tintColor={color} />
                  </View>
                }
              />
            ) : (
              <View style={{ width: 52, height: 52, borderRadius: 14, backgroundColor: color + "22", alignItems: "center", justifyContent: "center" }}>
                <SymbolView name={symbols[folderId]} size={26} tintColor={color} />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: "500", color: c.text }}>{item.name}</Text>
              <Text numberOfLines={1} style={{ fontSize: 13, color: c.muted, marginTop: 2 }}>{item.subtitle}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={`Opções de ${item.name}`} onPress={() => menu(item)} hitSlop={8} style={{ padding: space.item }}>
              <SymbolView name={glyph("ellipsis", "more_vert")} size={22} tintColor={c.text} />
            </Pressable>
          </Pressable>
</Animated.View>
        )
      }
    />
  );
}
