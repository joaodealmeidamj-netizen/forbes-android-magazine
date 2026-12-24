import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, useWindowDimensions, View, type GestureResponderEvent } from "react-native";

import { RecentFiles } from "@/components/RecentFiles";
import { StorageSection } from "@/components/StorageSection";
import { pickAvatar } from "@/lib/avatar";
import { importDocuments, recentFiles, useDevice } from "@/lib/device";
import { type Glyph, glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { allFolders, createFolder, type MyFolder, removeFolder, renameFolder, setFolderDeleted, useMyFolders } from "@/lib/myFolders";
import { showInfo, showPanel } from "@/lib/panel";
import { createInInternalStorage, friendly, gigabytes, mediaLibrary, useDownloadsFolder, useStorageAccess, useStoragePlaces } from "@/lib/storage";
import { useTabInsets } from "@/lib/tabInsets";
import { space } from "@/lib/theme";
import { useTrash } from "@/lib/trash";

const RED = "#c0362c";

type Item = { label: string; icon: Glyph; danger?: boolean };

const ownActions: Item[] = [
  { label: "Mudar o nome", icon: glyph("square.and.pencil", "edit_square") },
  { label: "Eliminar", icon: glyph("trash", "delete"), danger: true },
];
const mainActions: Item[] = [
  { label: "Nova pasta", icon: glyph("folder.badge.plus", "create_new_folder") },
  { label: "Importar ficheiro", icon: glyph("square.and.arrow.down", "upload_file") },
  { label: "Foto de perfil", icon: glyph("person.crop.circle", "account_circle") },
  { label: "Unidades externas", icon: glyph("sdcard", "sd_card") },
  { label: "Eliminados", icon: glyph("trash", "delete") },
];

const icons = {
  search: glyph("magnifyingglass", "search"),
  more: glyph("ellipsis", "more_horiz"),
  dots: glyph("ellipsis", "more_vert"),
  back: glyph("chevron.left", "arrow_back"),
  card: glyph("sdcard", "sd_card"),
  folder: glyph("folder.fill", "folder"),
};

/** Standard folders of the phone that have no page of their own here. */
const extraPlaces: Record<string, { color: string; symbol: Glyph }> = {
  camera: { color: "#d9622b", symbol: glyph("camera.fill", "photo_camera") },
  bluetooth: { color: "#3b82c4", symbol: glyph("dot.radiowaves.left.and.right", "bluetooth") },
};

type Target = { own?: MyFolder };
type Tile = { key: string; name: string; sub?: string; color: string; symbol: Glyph; onPress: () => void };

/** Also the "Unidades externas" page, which passes `external`. */
export default function FicheirosScreen({ external = false }: { external?: boolean }) {
  const insets = useTabInsets();
  const c = useSurface();
  const { height } = useWindowDimensions();
  const [menu, setMenu] = useState<{ items: Item[]; y: number; target?: Target } | null>(null);
  const mine = useMyFolders().filter((f) => !f.deleted);
  const { access } = useStorageAccess();
  const granted = access === "granted";
  const device = useDevice();
  const downloads = useDownloadsFolder(granted);
  const places = useStoragePlaces(granted);
  const trash = useTrash();

  // Only what the phone really has is listed: a kind with no file, no folder and no drive does not appear.
  const settled = !device.loading;
  const counts = {
    documentos: settled && device.documentsAccess === "granted" ? device.documents.length : null,
    fotografias: settled && device.access === "granted" ? device.photos.length : null,
    videos: settled && device.access === "granted" ? device.videos.length : null,
    musica: settled && device.access === "granted" ? device.music.length : null,
  };
  const countText = (n: number | null) => (n === null ? undefined : `${n}`);

  const go = (fn: () => void) => () => {
    tick();
    fn();
  };
  const tiles: Tile[] = [];
  for (const r of places?.roots ?? []) {
    tiles.push({
      key: `root-${r.id}`,
      name: r.primary ? "Armazenamento" : r.name,
      sub: r.total > 0 ? `${gigabytes(r.free)} livres` : r.primary ? "Interno" : undefined,
      color: r.primary ? "#4b5be0" : "#5b8def",
      symbol: r.primary ? glyph("iphone", "smartphone") : icons.card,
      onPress: go(() => router.push({ pathname: "/explorar", params: { path: r.path, title: r.name } })),
    });
  }
  const media: { id: "fotografias" | "videos" | "musica" | "documentos"; name: string; color: string; symbol: Glyph }[] = [
    { id: "fotografias", name: "Imagens", color: "#f0a020", symbol: glyph("photo.fill", "image") },
    { id: "videos", name: "Vídeos", color: "#e5484d", symbol: glyph("play.fill", "play_arrow") },
    { id: "musica", name: "Música", color: "#8275e0", symbol: glyph("music.note", "music_note") },
    { id: "documentos", name: "Documentos", color: "#2f86de", symbol: glyph("doc.text.fill", "description") },
  ];
  for (const m of media) {
    if (counts[m.id] === 0) continue;
    tiles.push({ key: m.id, name: m.name, sub: countText(counts[m.id]), color: m.color, symbol: m.symbol, onPress: go(() => router.push({ pathname: "/pasta/[id]", params: { id: m.id } })) });
  }
  for (const l of places?.locations ?? []) {
    const look = extraPlaces[l.id];
    if (!look) continue;
    tiles.push({ key: `loc-${l.id}`, name: l.name, color: look.color, symbol: look.symbol, onPress: go(() => router.push({ pathname: "/explorar", params: { path: l.path, title: l.name } })) });
  }
  if (trash.items && trash.items.length > 0) {
    tiles.push({ key: "lixo", name: "Caixote", sub: `${trash.items.length}`, color: "#d64545", symbol: glyph("trash.fill", "delete"), onPress: go(() => router.push("/lixo")) });
  }
  tiles.push({ key: "mais", name: "Mais", color: "#6b7280", symbol: glyph("ellipsis", "more_horiz"), onPress: () => openMenu(mainActions) });

  // Opens beside the pressed button, moved up when it would leave the screen.
  function openMenu(items: Item[], target?: Target, e?: GestureResponderEvent) {
    tick();
    const tall = items.length * 52 + 24;
    const y = Math.max(space.group, Math.min((e?.nativeEvent.pageY ?? height / 2) + 20, height - tall - insets.bottom - space.group));
    setMenu({ items, y, target });
  }

  const round = { width: 46, height: 46, borderRadius: 23, backgroundColor: c.search, alignItems: "center", justifyContent: "center" } as const;
  const card = { backgroundColor: c.card, borderRadius: 22, padding: space.inset, marginTop: space.item } as const;

  const choosePhoto = () =>
    pickAvatar()
      .then((done) => done && showPanel({ icon: glyph("person.crop.circle", "account_circle"), title: "Foto de perfil mudada", text: "A tua foto de perfil já está atualizada." }))
      .catch((e) => showPanel({ icon: glyph("exclamationmark.triangle", "warning"), title: "Não foi possível mudar a foto", text: e instanceof Error && /JPEG/.test(e.message) ? e.message : "Tenta outra vez com outra imagem." }));

  const newFolder = () =>
    showPanel({
      icon: glyph("folder.badge.plus", "create_new_folder"),
      title: "Nova pasta",
      text: granted ? "Cria uma pasta no armazenamento interno do telefone." : "Cria uma pasta tua para organizar ficheiros.",
      input: {
        placeholder: "Nome da pasta",
        label: "Criar pasta",
        // With access to the phone's storage the folder is a real one, shown by the phone's own file manager too.
        onSubmit: granted
          ? (name) =>
              createInInternalStorage(name)
                .then(() => showPanel({ icon: glyph("folder.badge.plus", "create_new_folder"), title: "Pasta criada", text: `"${name}" foi criada no armazenamento interno e já aparece no gestor de ficheiros do telefone.` }))
                .catch((e) => showPanel({ icon: glyph("exclamationmark.triangle", "warning"), title: "Não foi possível criar a pasta", text: friendly(e) }))
          : createFolder,
      },
    });

  const deleted = () => {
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

  const importFile = () => {
    if (!mediaLibrary) {
      importDocuments().catch(() => {});
      return;
    }
    showInfo("importar");
  };

  const run = (label: string, own?: MyFolder) => {
    if (label === "Nova pasta") return newFolder();
    if (label === "Eliminados") return deleted();
    if (label === "Importar ficheiro") return importFile();
    if (label === "Foto de perfil") return void choosePhoto();
    if (label === "Unidades externas") return router.push("/unidades");
    if (!own) return;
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

  const hasRecents = recentFiles(device, 5).length > 0;
  const showDownloads = granted && downloads && downloads.count > 0;
  const showCleaning = granted && mediaLibrary !== null;

  const bigCard = (label: string, sub: string, color: string, symbol: Glyph, onPress: () => void) => (
    <Pressable
      key={label}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={go(onPress)}
      style={{ flex: 1, minWidth: 0, backgroundColor: c.card, borderRadius: 22, padding: space.inset, minHeight: 88, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.item }}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ fontSize: 17, fontWeight: "700", color }}>{label}</Text>
        <Text numberOfLines={2} style={{ fontSize: 13, color: c.muted, marginTop: 2 }}>{sub}</Text>
      </View>
      <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: color, alignItems: "center", justifyContent: "center" }}>
        <SymbolView name={symbol} size={22} tintColor="#ffffff" />
      </View>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.page }}>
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
          ) : null}
          <Text accessibilityRole="header" style={{ flex: 1, fontSize: 28, fontWeight: "700", color: c.text }}>
            {external ? "Unidades externas" : "Ficheiros"}
          </Text>
          <Pressable accessibilityRole="search" accessibilityLabel="Pesquisar" onPress={go(() => router.push("/pesquisa"))} style={round}>
            <SymbolView name={icons.search} size={22} tintColor={c.text} />
          </Pressable>
          {external ? null : (
            <Pressable accessibilityRole="button" accessibilityLabel="Mais opções" onPress={(e) => openMenu(mainActions, undefined, e)} style={round}>
              <SymbolView name={icons.dots} size={22} tintColor={c.text} />
            </Pressable>
          )}
        </View>

        {external ? (
          // The drives the phone reports besides its own storage; none means no card is in.
          (places?.roots ?? []).filter((r) => !r.primary).length > 0 ? (
            <View style={card}>
              {(places?.roots ?? [])
                .filter((r) => !r.primary)
                .map((r) => (
                  <Pressable
                    key={r.id}
                    accessibilityRole="button"
                    accessibilityLabel={r.name}
                    onPress={go(() => router.push({ pathname: "/explorar", params: { path: r.path, title: r.name } }))}
                    style={{ flexDirection: "row", alignItems: "center", gap: space.inset, minHeight: 60 }}
                  >
                    <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: "#5b8def", alignItems: "center", justifyContent: "center" }}>
                      <SymbolView name={icons.card} size={24} tintColor="#ffffff" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 17, fontWeight: "600", color: c.text }}>{r.name}</Text>
                      {r.total > 0 ? <Text style={{ fontSize: 13, color: c.muted, marginTop: 2 }}>{`${gigabytes(r.free)} livres de ${gigabytes(r.total)}`}</Text> : null}
                    </View>
                  </Pressable>
                ))}
            </View>
          ) : (
            <View style={{ alignItems: "center", paddingVertical: space.pause }}>
              <SymbolView name={icons.card} size={64} tintColor={c.muted} />
              <Text style={{ fontSize: 19, fontWeight: "700", color: c.text, marginTop: space.inset }}>Nenhuma unidade ligada</Text>
              <Text style={{ fontSize: 15, color: c.muted, textAlign: "center", marginTop: space.stack }}>Os cartões de memória e outras unidades vão aparecer aqui.</Text>
            </View>
          )
        ) : (
          <>
            {access === "denied" ? <StorageSection /> : null}

            {showDownloads || showCleaning ? (
              <View style={{ flexDirection: "row", gap: space.item, marginTop: space.margin }}>
                {showDownloads && downloads ? bigCard("Downloads", `${downloads.count} ${downloads.count === 1 ? "item" : "itens"}`, "#1a9e6e", glyph("arrow.down", "download"), () => router.push({ pathname: "/explorar", params: { path: downloads.path, title: "Downloads" } })) : null}
                {showCleaning ? bigCard("Limpeza", "Ficheiros grandes, repetidos e antigos", "#e8602c", glyph("sparkles", "auto_fix_high"), () => router.push("/limpeza")) : null}
              </View>
            ) : null}

            {tiles.length > 1 ? (
              <View style={{ ...card, flexDirection: "row", flexWrap: "wrap", rowGap: space.inset, paddingHorizontal: 4 }}>
                {tiles.map((t) => (
                  <Pressable key={t.key} accessibilityRole="button" accessibilityLabel={t.name} onPress={t.onPress} style={{ width: "25%", alignItems: "center", paddingHorizontal: 2 }}>
                    <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: t.color, alignItems: "center", justifyContent: "center" }}>
                      <SymbolView name={t.symbol} size={26} tintColor="#ffffff" />
                    </View>
                    <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: "600", color: c.text, marginTop: 6 }}>{t.name}</Text>
                    <Text numberOfLines={1} style={{ fontSize: 11, color: c.muted, marginTop: 1, minHeight: 14 }}>{t.sub ?? " "}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}

            {hasRecents ? (
              <View style={card}>
                <Text style={{ fontSize: 17, fontWeight: "700", color: c.text }}>Recentes</Text>
                <RecentFiles />
              </View>
            ) : null}

            {mine.length > 0 ? (
              <View style={card}>
                <Text style={{ fontSize: 17, fontWeight: "700", color: c.text }}>As minhas pastas</Text>
                {mine.map((f) => (
                  <Pressable
                    key={f.id}
                    accessibilityRole="button"
                    accessibilityLabel={f.name}
                    onPress={go(() => showPanel({ icon: icons.folder, title: f.name, text: "Esta pasta está vazia. Poderás juntar ficheiros quando o acesso ao telefone estiver ligado." }))}
                    style={{ flexDirection: "row", alignItems: "center", gap: space.inset, minHeight: 58 }}
                  >
                    <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: "#5b8def", alignItems: "center", justifyContent: "center" }}>
                      <SymbolView name={icons.folder} size={22} tintColor="#ffffff" />
                    </View>
                    <Text numberOfLines={1} style={{ flex: 1, fontSize: 16, fontWeight: "500", color: c.text }}>{f.name}</Text>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Opções de ${f.name}`} onPress={(e) => openMenu(ownActions, { own: f }, e)} hitSlop={8} style={{ padding: 8 }}>
                      <SymbolView name={icons.more} size={22} tintColor={c.text} />
                    </Pressable>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      <Modal visible={menu !== null} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setMenu(null)}>
        <Pressable accessibilityLabel="Fechar menu" onPress={() => setMenu(null)} style={{ flex: 1 }}>
          {menu && (
            <View
              style={{ position: "absolute", top: menu.y, right: space.margin, width: 260, backgroundColor: c.card, borderRadius: 20, borderWidth: 1, borderColor: c.search, paddingVertical: 8, elevation: 8, shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 16, shadowOffset: { width: 0, height: 6 } }}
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
