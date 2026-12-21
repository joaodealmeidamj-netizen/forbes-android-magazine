import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Modal, Platform, Pressable, ScrollView, Text, useWindowDimensions, View, type GestureResponderEvent } from "react-native";

import { FileArt, FolderArt } from "@/components/FileArt";
import { useToast } from "@/components/ui/Toast";
import { type FolderId, type Glyph, glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { useTabInsets } from "@/lib/tabInsets";
import { space } from "@/lib/theme";

// Interface only: no file is read, changed or created here.
const RED = "#c0362c";
const SERIF = Platform.select({ ios: "Georgia", default: "serif" });

type Item = { label: string; icon: Glyph; danger?: boolean };

const fileActions: Item[] = [
  { label: "Copiar", icon: glyph("doc.on.doc", "content_copy") },
  { label: "Mover", icon: glyph("arrow.up.and.down.and.arrow.left.and.right", "open_with") },
  { label: "Mudar o nome", icon: glyph("square.and.pencil", "edit_square") },
  { label: "Partilhar", icon: glyph("square.and.arrow.up", "share") },
  { label: "Eliminar", icon: glyph("trash", "delete"), danger: true },
];
const addActions: Item[] = [
  { label: "Nova pasta", icon: glyph("folder.badge.plus", "create_new_folder") },
  { label: "Importar ficheiro", icon: glyph("square.and.arrow.down", "upload_file") },
];
const mainActions: Item[] = [
  { label: "Selecionar", icon: glyph("checkmark.circle", "check_circle") },
  { label: "Ordenar", icon: glyph("arrow.up.arrow.down", "swap_vert") },
  { label: "Eliminados", icon: glyph("trash", "delete") },
];

const folderRows: { name: string; color: string; symbol: Glyph; id?: FolderId }[] = [
  { name: "Documentos", color: "#2f86de", symbol: glyph("doc.text.fill", "description"), id: "documentos" },
  { name: "Imagens", color: "#f0a020", symbol: glyph("photo.fill", "image"), id: "fotografias" },
  { name: "Vídeos", color: "#e5484d", symbol: glyph("video.fill", "videocam"), id: "videos" },
  { name: "Música", color: "#8275e0", symbol: glyph("music.note", "music_note"), id: "musica" },
  { name: "Transferências", color: "#1a9e6e", symbol: glyph("arrow.down", "download") },
];

const icons = {
  menu: glyph("line.3.horizontal", "menu"),
  grid: glyph("square.grid.2x2", "grid_view"),
  list: glyph("list.bullet", "view_list"),
  plus: glyph("plus", "add"),
  newFolder: glyph("plus", "add"),
  search: glyph("magnifyingglass", "search"),
  more: glyph("ellipsis", "more_horiz"),
  back: glyph("chevron.left", "arrow_back"),
  card: glyph("sdcard", "sd_card"),
};

/** Also the "Unidades externas" page, which passes `external`. */
export default function FicheirosScreen({ external = false }: { external?: boolean }) {
  const insets = useTabInsets();
  const c = useSurface();
  const toast = useToast();
  const { height } = useWindowDimensions();
  const [grid, setGrid] = useState(false);
  const [menu, setMenu] = useState<{ items: Item[]; y: number; left: boolean } | null>(null);

  const soon = () => toast.show({ message: "Em breve" });
  // Opens beside the pressed button, moved up when it would leave the screen.
  const open = (items: Item[], left = false) => (e: GestureResponderEvent) => {
    tick();
    const tall = items.length * 52 + 24;
    const y = Math.max(space.group, Math.min(e.nativeEvent.pageY + 20, height - tall - insets.bottom - space.group));
    setMenu({ items, y, left });
  };

  const round = { width: 46, height: 46, borderRadius: 23, backgroundColor: c.search, alignItems: "center", justifyContent: "center" } as const;
  const heading = { fontSize: 17, fontWeight: "600", color: c.text, marginTop: space.margin, marginBottom: space.stack } as const;
  const line = { height: 1, backgroundColor: c.search } as const;
  const more = (name: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`Opções de ${name}`} onPress={open(fileActions)} hitSlop={8} style={{ padding: 8 }}>
      <SymbolView name={icons.more} size={22} tintColor={c.text} />
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.card }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingTop: insets.top + space.stack, paddingBottom: insets.bottom + space.group, paddingHorizontal: space.margin }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.item }}>
          {external ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Voltar" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} style={round}>
              <SymbolView name={icons.back} size={24} tintColor={c.text} />
            </Pressable>
          ) : (
            <Pressable accessibilityRole="button" accessibilityLabel="Menu" onPress={open(mainActions, true)} style={round}>
              <SymbolView name={icons.menu} size={24} tintColor={c.text} />
            </Pressable>
          )}
          <View style={{ flex: 1 }} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={grid ? "Ver em lista" : "Ver em grelha"}
            onPress={() => {
              tick();
              setGrid(!grid);
            }}
            style={round}
          >
            <SymbolView name={grid ? icons.list : icons.grid} size={24} tintColor={c.text} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Adicionar" onPress={open(addActions)} style={round}>
            <SymbolView name={icons.plus} size={24} tintColor={c.text} />
          </Pressable>
        </View>

        <Text accessibilityRole="header" style={{ fontFamily: SERIF, fontSize: 36, color: c.text, marginTop: space.stack }}>
          {external ? "Unidades externas" : "Ficheiros"}
        </Text>
        <Pressable
          accessibilityRole="search"
          accessibilityLabel="Pesquisar"
          onPress={() => router.push("/pesquisa")}
          style={{ flexDirection: "row", alignItems: "center", gap: space.item, backgroundColor: c.search, borderRadius: 18, paddingHorizontal: space.inset, minHeight: 52, marginTop: space.stack }}
        >
          <SymbolView name={icons.search} size={22} tintColor={c.muted} />
          <Text style={{ fontSize: 16, color: c.muted }}>Pesquisar</Text>
        </Pressable>

        {external ? (
          // No drive is detected yet: a memory card will be listed here once it is.
          <View style={{ alignItems: "center", paddingVertical: space.pause }}>
            <SymbolView name={icons.card} size={64} tintColor={c.muted} />
            <Text style={{ fontSize: 19, fontWeight: "700", color: c.text, marginTop: space.inset }}>Nenhuma unidade ligada</Text>
            <Text style={{ fontSize: 15, color: c.muted, textAlign: "center", marginTop: space.stack }}>Os cartões de memória e outras unidades vão aparecer aqui.</Text>
          </View>
        ) : (
          <>
          <Text style={heading}>Recentes</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.inset, paddingVertical: space.item }}>
            <FileArt type="PDF" color="#d93a35" size={46} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 17, fontWeight: "600", color: c.text }}>Relatório.pdf</Text>
              <Text style={{ fontSize: 14, color: c.muted }}>PDF · 2,4 MB</Text>
            </View>
            {more("Relatório.pdf")}
          </View>
          <View style={line} />

          <Text style={heading}>Pastas</Text>
          <View style={grid ? { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" } : undefined}>
            {folderRows.map((f) => (
              <Pressable
                key={f.name}
                accessibilityRole="button"
                accessibilityLabel={f.name}
                onPress={() => {
                  tick();
                  if (f.id) router.push({ pathname: "/pasta/[id]", params: { id: f.id } });
                  else soon();
                }}
                style={
                  grid
                    ? { width: "48%", alignItems: "center", gap: space.stack, paddingVertical: space.inset }
                    : { flexDirection: "row", alignItems: "center", gap: space.inset, minHeight: 60 }
                }
              >
                <FolderArt color={f.color} symbol={f.symbol} size={grid ? 88 : 52} />
                <Text style={{ flex: grid ? undefined : 1, fontSize: 17, fontWeight: "500", color: c.text }}>{f.name}</Text>
                {more(f.name)}
              </Pressable>
            ))}
          </View>
          <View style={line} />
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              tick();
              soon();
            }}
            style={{ flexDirection: "row", alignItems: "center", gap: space.inset, minHeight: 60 }}
          >
            <FolderArt color="#8b93a1" symbol={icons.newFolder} size={52} />
            <Text style={{ fontSize: 17, fontWeight: "500", color: c.text }}>Nova pasta</Text>
          </Pressable>
          </>
        )}
      </ScrollView>

      <Modal visible={menu !== null} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setMenu(null)}>
        <Pressable accessibilityLabel="Fechar menu" onPress={() => setMenu(null)} style={{ flex: 1 }}>
          {menu && (
            <View
              style={{ position: "absolute", top: menu.y, ...(menu.left ? { left: space.margin } : { right: space.margin }), width: 260, backgroundColor: c.card, borderRadius: 20, borderWidth: 1, borderColor: c.search, paddingVertical: 8, elevation: 8, shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 16, shadowOffset: { width: 0, height: 6 } }}
            >
              {menu.items.map((item) => (
                <Pressable
                  key={item.label}
                  accessibilityRole="button"
                  onPress={() => {
                    tick();
                    setMenu(null);
                    soon();
                  }}
                  style={{ flexDirection: "row", alignItems: "center", gap: space.inset, minHeight: 52, paddingHorizontal: space.inset, borderTopWidth: item.danger ? 1 : 0, borderTopColor: c.search }}
                >
                  <SymbolView name={item.icon} size={22} tintColor={item.danger ? RED : c.text} />
                  <Text style={{ fontSize: 16, color: item.danger ? RED : c.text }}>{item.label}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </Pressable>
      </Modal>
    </View>
  );
}
