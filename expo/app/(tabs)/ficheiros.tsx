import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Modal, Platform, Pressable, ScrollView, Text, useWindowDimensions, View, type GestureResponderEvent } from "react-native";

import { FolderArt } from "@/components/FileArt";
import { RecentFiles } from "@/components/RecentFiles";
import { StorageSection } from "@/components/StorageSection";
import { useDevice } from "@/lib/device";
import { type FolderId, type Glyph, glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { allFolders, createFolder, type MyFolder, removeFolder, renameFolder, setFolderDeleted, useMyFolders } from "@/lib/myFolders";
import { type InfoId, showInfo, showPanel } from "@/lib/panel";
import { createInInternalStorage, friendly, useDownloadsFolder, useStorageAccess } from "@/lib/storage";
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

const folderRows: { name: string; color: string; symbol: Glyph; id?: FolderId; downloads?: boolean }[] = [
  { name: "Documentos", color: "#2f86de", symbol: glyph("doc.text.fill", "description"), id: "documentos" },
  { name: "Imagens", color: "#f0a020", symbol: glyph("photo.fill", "image"), id: "fotografias" },
  { name: "Vídeos", color: "#e5484d", symbol: glyph("video.fill", "videocam"), id: "videos" },
  { name: "Música", color: "#8275e0", symbol: glyph("music.note", "music_note"), id: "musica" },
  { name: "Transferências", color: "#1a9e6e", symbol: glyph("arrow.down", "download"), downloads: true },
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

type Target = { own?: MyFolder };
type Order = "original" | "az" | "za";

// Menu entries that only explain themselves for now.
const actionInfo: Record<string, InfoId> = {
  Selecionar: "selecionar",
  Copiar: "copiar",
  Mover: "mover",
  Partilhar: "partilhar",
  "Importar ficheiro": "importar",
};

/** Also the "Unidades externas" page, which passes `external`. */
export default function FicheirosScreen({ external = false }: { external?: boolean }) {
  const insets = useTabInsets();
  const c = useSurface();
  const { height } = useWindowDimensions();
  const [grid, setGrid] = useState(false);
  const [menu, setMenu] = useState<{ items: Item[]; y: number; left: boolean; target?: Target } | null>(null);
  const [order, setOrder] = useState<Order>("original");
  const mine = useMyFolders();
  const { access } = useStorageAccess();
  const device = useDevice();
  const downloads = useDownloadsFolder(access === "granted");

  // A folder the phone has nothing for is not listed: only what really exists shows.
  const settled = !device.loading;
  const empty: Partial<Record<FolderId, boolean>> = {
    documentos: settled && device.documentsAccess === "granted" && device.documents.length === 0,
    fotografias: settled && device.access === "granted" && device.photos.length === 0,
    videos: settled && device.access === "granted" && device.videos.length === 0,
    musica: settled && device.access === "granted" && device.music.length === 0,
  };

  // Opens beside the pressed button, moved up when it would leave the screen.
  const open = (items: Item[], left = false, target?: Target) => (e: GestureResponderEvent) => {
    tick();
    const tall = items.length * 52 + 24;
    const y = Math.max(space.group, Math.min(e.nativeEvent.pageY + 20, height - tall - insets.bottom - space.group));
    setMenu({ items, y, left, target });
  };

  const round = { width: 46, height: 46, borderRadius: 23, backgroundColor: c.search, alignItems: "center", justifyContent: "center" } as const;
  const heading = { fontSize: 17, fontWeight: "600", color: c.text, marginTop: space.margin, marginBottom: space.stack } as const;
  const line = { height: 1, backgroundColor: c.search } as const;
  const rows = [
    ...folderRows
      .filter((f) => (f.id ? !empty[f.id] : f.downloads ? (downloads?.count ?? 0) > 0 : true))
      .map((f) => ({ ...f, own: undefined as MyFolder | undefined })),
    ...mine
      .filter((f) => !f.deleted)
      .map((f) => ({ name: f.name, color: "#5b8def", symbol: glyph("folder.fill", "folder"), id: undefined, downloads: undefined, own: f })),
  ];
  if (order !== "original") rows.sort((a, b) => a.name.localeCompare(b.name, "pt") * (order === "az" ? 1 : -1));

  const newFolder = () => {
    if (external) return showInfo("semUnidade");
    showPanel({
      icon: glyph("folder.badge.plus", "create_new_folder"),
      title: "Nova pasta",
      text: access === "granted" ? "Cria uma pasta no armazenamento interno do telefone." : "Cria uma pasta tua para organizar ficheiros.",
      input: {
        placeholder: "Nome da pasta",
        label: "Criar pasta",
        // With access to the phone's storage the folder is a real one, shown by the phone's own file manager too.
        onSubmit:
          access === "granted"
            ? (name) =>
                createInInternalStorage(name)
                  .then(() => showPanel({ icon: glyph("folder.badge.plus", "create_new_folder"), title: "Pasta criada", text: `"${name}" foi criada no armazenamento interno e já aparece no gestor de ficheiros do telefone.` }))
                  .catch((e) => showPanel({ icon: glyph("exclamationmark.triangle", "warning"), title: "Não foi possível criar a pasta", text: friendly(e) }))
            : createFolder,
      },
    });
  };
  const trash = () => {
    const gone = allFolders().filter((f) => f.deleted);
    showPanel({
      icon: glyph("trash", "delete"),
      title: "Eliminados",
      text: gone.length ? "Toca numa pasta para a restaurar ou apagar de vez." : "As pastas que eliminares ficam aqui. Ainda não há nada.",
      choices: gone.map((f) => ({
        label: f.name,
        onPress: () =>
          showPanel({
            icon: glyph("trash", "delete"),
            title: f.name,
            text: "O que queres fazer com esta pasta?",
            choices: [
              { label: "Restaurar", onPress: () => setFolderDeleted(f.id, false) },
              { label: "Apagar de vez", danger: true, onPress: () => removeFolder(f.id) },
            ],
          }),
      })),
    });
  };
  const sort = () =>
    showPanel({
      icon: glyph("arrow.up.arrow.down", "swap_vert"),
      title: "Ordenar",
      text: "Escolhe a ordem das pastas.",
      choices: (
        [
          ["original", "Ordem original"],
          ["az", "Nome (A a Z)"],
          ["za", "Nome (Z a A)"],
        ] as const
      ).map(([value, label]) => ({ label, selected: order === value, onPress: () => setOrder(value) })),
    });

  const run = (label: string, own?: MyFolder) => {
    if (label === "Nova pasta") return newFolder();
    if (label === "Eliminados") return trash();
    if (label === "Ordenar") return external ? showInfo("ordenar") : sort();
    if (label !== "Mudar o nome" && label !== "Eliminar") return showInfo(actionInfo[label]);
    if (!own) return showInfo("pastaDoSistema");
    if (label === "Eliminar") {
      return showPanel({
        icon: glyph("trash", "delete"),
        title: `Eliminar "${own.name}"?`,
        text: "A pasta vai para Eliminados e podes restaurá-la depois.",
        choices: [{ label: "Eliminar", danger: true, onPress: () => setFolderDeleted(own.id, true) }],
      });
    }
    showPanel({
      icon: glyph("square.and.pencil", "edit_square"),
      title: "Mudar o nome",
      text: "Escreve o novo nome da pasta.",
      input: { initial: own.name, placeholder: "Nome da pasta", label: "Guardar", onSubmit: (name) => renameFolder(own.id, name) },
    });
  };

  const more = (name: string, own?: MyFolder) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`Opções de ${name}`} onPress={open(fileActions, false, { own })} hitSlop={8} style={{ padding: 8 }}>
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
          <StorageSection />
          <Text style={heading}>Recentes</Text>
          <RecentFiles />
          <View style={line} />

          <Text style={heading}>Pastas</Text>
          <View style={grid ? { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" } : undefined}>
            {rows.map((f) => (
              <Pressable
                key={f.own?.id ?? f.name}
                accessibilityRole="button"
                accessibilityLabel={f.name}
                onPress={() => {
                  tick();
                  if (f.id) router.push({ pathname: "/pasta/[id]", params: { id: f.id } });
                  else if (f.own) showPanel({ icon: glyph("folder", "folder"), title: f.name, text: "Esta pasta está vazia. Poderás juntar ficheiros quando o acesso ao telefone estiver ligado." });
                else if (f.downloads && downloads) router.push({ pathname: "/explorar", params: { path: downloads.path, title: f.name } });
                else showInfo("transferencias");
                }}
                style={
                  grid
                    ? { width: "48%", alignItems: "center", gap: space.stack, paddingVertical: space.inset }
                    : { flexDirection: "row", alignItems: "center", gap: space.inset, minHeight: 60 }
                }
              >
                <FolderArt color={f.color} symbol={f.symbol} size={grid ? 88 : 52} />
                <Text style={{ flex: grid ? undefined : 1, fontSize: 17, fontWeight: "500", color: c.text }}>{f.name}</Text>
                {more(f.name, f.own)}
              </Pressable>
            ))}
          </View>
          <View style={line} />
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              tick();
              newFolder();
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
                    run(item.label, menu.target?.own);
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
