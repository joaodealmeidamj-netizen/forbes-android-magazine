import { notify, plural } from "@/lib/alerts";
import { router, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import Animated from "react-native-reanimated";
import { FlatList, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FolderArt } from "@/components/FileArt";
import { useToast } from "@/components/ui/Toast";
import { shortDate, sizeText } from "@/lib/device";
import { type Glyph, glyph, useSurface } from "@/lib/folders";
import { Loading } from "@/components/Loading";
import { useCloud } from "@/lib/cloud";
import { tick } from "@/lib/haptics";
import { type FxKind, withFx } from "@/lib/actionFx";
import { rowFx } from "@/lib/rowFx";
import { showPanel } from "@/lib/panel";
import {
  bytesText,
  copyEntries,
  createFolder,
  deleteEntries,
  friendly,
  getInfo,
  moveEntries,
  openWithApp,
  renameEntry,
  setClipboard,
  shareWithApps,
  type StorageEntry,
  useClipboard,
  useDirectory,
} from "@/lib/storage";
import { sendToCloud } from "@/lib/transfer";
import { space } from "@/lib/theme";
import { moveToTrash, TRASH_DAYS } from "@/lib/trash";

const RED = "#d64545";
const BLUE = "#1d6fe0";

const icons = {
  back: glyph("chevron.left", "arrow_back"),
  select: glyph("checkmark.circle", "check_circle"),
  plus: glyph("plus", "add"),
  more: glyph("ellipsis", "more_horiz"),
  checked: glyph("checkmark.circle.fill", "check_circle"),
  unchecked: glyph("circle", "radio_button_unchecked"),
  copy: glyph("doc.on.doc", "content_copy"),
  move: glyph("arrow.up.and.down.and.arrow.left.and.right", "open_with"),
  share: glyph("square.and.arrow.up", "share"),
  trash: glyph("trash", "delete"),
  edit: glyph("square.and.pencil", "edit_square"),
  info: glyph("info.circle", "info"),
  folder: glyph("folder.fill", "folder"),
  newFolder: glyph("folder.badge.plus", "create_new_folder"),
  paste: glyph("doc.on.clipboard", "content_paste"),
  warning: glyph("exclamationmark.triangle", "warning"),
};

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

const fail = (error: unknown) =>
  showPanel({ icon: icons.warning, title: "Não foi possível concluir", text: friendly(error) });

/** A real folder of the phone: what is listed here is what the phone's own file manager shows. */
export default function ExplorarScreen() {
  const { path, title } = useLocalSearchParams<{ path: string; title?: string }>();
  const c = useSurface();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { entries, error, reload } = useDirectory(path);
  const clip = useClipboard();
  const cloud = useCloud();
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);

  const endSelection = () => {
    setSelecting(false);
    setSelected([]);
  };

  /** Runs one change to the storage, then shows the folder as it is now. */
  const run = async (job: () => Promise<unknown>, after?: () => void, fx?: { kind: FxKind; label: string; count: number }) => {
    try {
      await (fx ? withFx(fx.kind, fx.label, fx.count, job) : job());
      after?.();
    } catch (e) {
      fail(e);
    }
    reload();
  };

  const newFolder = () =>
    showPanel({
      icon: icons.newFolder,
      title: "Nova pasta",
      text: "A pasta é criada aqui e aparece também no gestor de ficheiros do telefone.",
      input: { placeholder: "Nome da pasta", label: "Criar pasta", onSubmit: (name) => run(() => createFolder(path, name), undefined, { kind: "create", label: name, count: 1 }) },
    });

  const rename = (entry: StorageEntry) =>
    showPanel({
      icon: icons.edit,
      title: "Mudar o nome",
      text: entry.isDirectory ? "Escreve o novo nome da pasta." : "Escreve o novo nome do ficheiro.",
      input: { initial: entry.name, placeholder: "Nome", label: "Guardar", onSubmit: (name) => run(() => renameEntry(entry.path, name), undefined, { kind: "rename", label: name, count: 1 }) },
    });

  const confirmDelete = (paths: string[], label: string, after?: () => void) =>
    showPanel({
      icon: icons.trash,
      title: `Eliminar ${label}?`,
      text: `Vai para o caixote do lixo e fica lá ${TRASH_DAYS} dias antes de desaparecer. Podes restaurar até lá.`,
      choices: [
        {
          label: "Mover para o caixote",
          onPress: () =>
            run(
              () =>
                moveToTrash(
                  paths.map((p) => {
                    const e = entries?.find((x) => x.path === p);
                    return { path: p, name: e?.name ?? p.slice(p.lastIndexOf("/") + 1), isDirectory: e?.isDirectory ?? false, size: e?.size ?? 0 };
                  }),
                ),
              () => {
                notify({ title: "Movido para o caixote", text: `${plural(paths.length, "item foi movido", "itens foram movidos")} para o caixote do lixo.`, category: "Ficheiros", kind: "delete" });
                after?.();
              },
              { kind: "delete", label: label, count: paths.length },
            ),
        },
        {
          label: "Eliminar para sempre",
          danger: true,
          onPress: () =>
            run(
              () => deleteEntries(paths),
              () => {
                notify({ title: "Eliminação concluída", text: `${plural(paths.length, "item foi eliminado", "itens foram eliminados")} do telefone.`, category: "Ficheiros", kind: "delete" });
                after?.();
              },
              { kind: "delete", label: label, count: paths.length },
            ),
        },
      ],
    });

  const pick = (mode: "copy" | "move", paths: string[]) => {
    setClipboard({ mode, paths });
    endSelection();
    toast.show({ message: mode === "copy" ? "Copiado. Abre a pasta de destino e toca em Colar." : "Pronto a mover. Abre a pasta de destino e toca em Colar." });
  };

  const share = (paths: string[], mime: string | null = null) => {
    try {
      shareWithApps(paths, mime);
    } catch (e) {
      fail(e);
    }
  };

  const properties = async (entry: StorageEntry) => {
    try {
      const info = await getInfo(entry.path);
      showPanel({
        icon: icons.info,
        title: info.name,
        text: [
          `Localização: ${info.parent ?? info.path}`,
          `Tipo: ${info.isDirectory ? "Pasta" : (info.mime ?? "Ficheiro")}`,
          `Tamanho: ${bytesText(info.size)}`,
          info.items !== null ? `Itens: ${info.items}` : null,
          `Modificado: ${shortDate(info.modified)}`,
          `Leitura: ${info.readable ? "sim" : "não"} · Escrita: ${info.writable ? "sim" : "não"}`,
        ]
          .filter(Boolean)
          .join("\n"),
      });
    } catch (e) {
      fail(e);
    }
  };

  const open = (entry: StorageEntry) => {
    tick();
    if (entry.isDirectory) {
      router.push({ pathname: "/explorar", params: { path: entry.path, title: entry.name } });
      return;
    }
    const { reader } = lookOf(entry);
    if (reader) {
      router.push({ pathname: "/ver/[tipo]", params: { tipo: reader, uri: `file://${entry.path}`, name: entry.name, date: shortDate(entry.modified) } });
      return;
    }
    try {
      openWithApp(entry.path, entry.mime);
    } catch (e) {
      fail(e);
    }
  };

  const menu = (entry: StorageEntry) => {
    tick();
    showPanel({
      icon: entry.isDirectory ? icons.folder : lookOf(entry).symbol,
      title: entry.name,
      text: entry.isDirectory ? `${entry.items ?? 0} ${entry.items === 1 ? "item" : "itens"}` : `${sizeText(entry.size)} · ${shortDate(entry.modified)}`,
      choices: [
        { label: "Abrir", onPress: () => open(entry) },
        ...(entry.isDirectory ? [] : [{ label: "Partilhar", onPress: () => share([entry.path], entry.mime) }]),
        ...(entry.isDirectory ? [] : [{ label: "Transferir para a nuvem", onPress: () => sendToCloud({ path: entry.path, name: entry.name, mime: entry.mime }, cloud.folders) }]),
        { label: "Copiar", onPress: () => pick("copy", [entry.path]) },
        { label: "Mover", onPress: () => pick("move", [entry.path]) },
        { label: "Mudar o nome", onPress: () => rename(entry) },
        { label: "Propriedades", onPress: () => properties(entry) },
        { label: "Eliminar", danger: true, onPress: () => confirmDelete([entry.path], `"${entry.name}"`) },
      ],
    });
  };

  const toggle = (entry: StorageEntry) =>
    setSelected((now) => (now.includes(entry.path) ? now.filter((p) => p !== entry.path) : [...now, entry.path]));

  const paste = () => {
    if (!clip) return;
    const into = (p: string) => p.slice(p.lastIndexOf("/") + 1);
    const job = clip.mode === "copy" ? copyEntries : moveEntries;
    run(
      () => job(clip.paths, path),
      () => {
        const copied = clip.mode === "copy";
        const dest = path.split("/").filter(Boolean).pop() ?? "o armazenamento";
        notify({
          title: copied ? "Cópia concluída" : "Movimento concluído",
          text: `${plural(clip.paths.length, "item foi", "itens foram")} ${copied ? "copiado" : "movido"}${clip.paths.length === 1 ? "" : "s"} para ${dest}.`,
          category: "Ficheiros",
          kind: copied ? "copy" : "move",
        });
        setClipboard(null);
        toast.show({ message: copied ? "Copiado para esta pasta." : "Movido para esta pasta." });
      },
      { kind: clip.mode, label: into(clip.paths[0]), count: clip.paths.length },
    );
  };

  const round = { width: 46, height: 46, borderRadius: 23, backgroundColor: c.search, alignItems: "center", justifyContent: "center" } as const;
  const count = selected.length;
  const bar = { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: c.page, paddingTop: space.item, paddingBottom: insets.bottom + space.item, paddingHorizontal: space.margin } as const;

  const barAction = (label: string, icon: Glyph, onPress: () => void, danger = false) => (
    <Pressable
      key={label}
      accessibilityRole="button"
      accessibilityState={{ disabled: count === 0 }}
      disabled={count === 0}
      onPress={() => {
        tick();
        onPress();
      }}
      style={{ flex: 1, alignItems: "center", gap: 4, paddingVertical: space.item, opacity: count === 0 ? 0.4 : 1 }}
    >
      <SymbolView name={icon} size={24} tintColor={danger ? RED : c.text} />
      <Text style={{ fontSize: 12, fontWeight: "600", color: danger ? RED : c.text }}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.card }}>
      <FlatList
        data={entries ?? []}
        extraData={`${selecting}${selected.join("|")}`}
        keyExtractor={(e) => e.path}
        contentContainerStyle={{ paddingTop: insets.top + space.stack, paddingBottom: insets.bottom + 120, paddingHorizontal: space.margin }}
        ListHeaderComponent={
          <View style={{ marginBottom: space.stack }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.item }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Voltar"
                onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
                style={round}
              >
                <SymbolView name={icons.back} size={24} tintColor={c.text} />
              </Pressable>
              <View style={{ flex: 1 }} />
              {selecting ? (
                <Pressable accessibilityRole="button" onPress={endSelection} style={{ paddingHorizontal: space.inset, minHeight: 46, justifyContent: "center" }}>
                  <Text style={{ fontSize: 16, fontWeight: "600", color: BLUE }}>Cancelar</Text>
                </Pressable>
              ) : (
                <>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Selecionar"
                    onPress={() => {
                      tick();
                      setSelecting(true);
                    }}
                    style={round}
                  >
                    <SymbolView name={icons.select} size={24} tintColor={c.text} />
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Nova pasta"
                    onPress={() => {
                      tick();
                      newFolder();
                    }}
                    style={round}
                  >
                    <SymbolView name={icons.plus} size={24} tintColor={c.text} />
                  </Pressable>
                </>
              )}
            </View>
            <Text accessibilityRole="header" numberOfLines={1} style={{ fontSize: 30, fontWeight: "700", color: c.text, marginTop: space.stack }}>
              {selecting ? (count === 0 ? "Escolhe itens" : `${count} ${count === 1 ? "selecionado" : "selecionados"}`) : (title ?? path)}
            </Text>
            <Text numberOfLines={1} style={{ fontSize: 13, color: c.muted, marginTop: 2 }}>
              {path}
            </Text>
          </View>
        }
        ListEmptyComponent={
          entries === null && !error ? (
            <Loading label="A abrir a pasta…" />
          ) : (
            <Text style={{ fontSize: 16, color: c.muted, textAlign: "center", paddingVertical: space.pause }}>{error ?? "Pasta vazia"}</Text>
          )
        }
        renderItem={({ item }) => {
          const look = lookOf(item);
          const chosen = selected.includes(item.path);
          return (
            <Animated.View {...rowFx}>
<Pressable
              accessibilityRole="button"
              accessibilityLabel={item.name}
              accessibilityState={{ selected: chosen }}
              onPress={() => (selecting ? toggle(item) : open(item))}
              onLongPress={() => {
                tick();
                setSelecting(true);
                if (!chosen) toggle(item);
              }}
              style={{ flexDirection: "row", alignItems: "center", gap: space.inset, minHeight: 60 }}
            >
              {item.isDirectory ? (
                <FolderArt color="#5b8def" symbol={icons.folder} size={46} />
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
              {selecting ? (
                <SymbolView name={chosen ? icons.checked : icons.unchecked} size={26} tintColor={chosen ? BLUE : c.muted} />
              ) : (
                <Pressable accessibilityRole="button" accessibilityLabel={`Opções de ${item.name}`} onPress={() => menu(item)} hitSlop={8} style={{ padding: 8 }}>
                  <SymbolView name={icons.more} size={22} tintColor={c.text} />
                </Pressable>
              )}
            </Pressable>
</Animated.View>
          );
        }}
      />

      {selecting ? (
        <View style={{ ...bar, flexDirection: "row" }}>
          {barAction("Copiar", icons.copy, () => pick("copy", selected))}
          {barAction("Mover", icons.move, () => pick("move", selected))}
          {barAction("Partilhar", icons.share, () => share(selected))}
          {barAction("Eliminar", icons.trash, () => confirmDelete(selected, `${count} ${count === 1 ? "item" : "itens"}`, endSelection), true)}
        </View>
      ) : clip ? (
        <View style={{ ...bar, flexDirection: "row", alignItems: "center", gap: space.item }}>
          <SymbolView name={icons.paste} size={24} tintColor={c.text} />
          <Text style={{ flex: 1, fontSize: 15, fontWeight: "600", color: c.text }}>
            {clip.mode === "copy" ? "Copiar" : "Mover"} {clip.paths.length} {clip.paths.length === 1 ? "item" : "itens"}
          </Text>
          <Pressable accessibilityRole="button" onPress={() => setClipboard(null)} style={{ paddingHorizontal: space.inset, minHeight: 46, justifyContent: "center" }}>
            <Text style={{ fontSize: 15, fontWeight: "600", color: c.muted }}>Cancelar</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              tick();
              paste();
            }}
            style={{ backgroundColor: BLUE, borderRadius: 23, minHeight: 46, paddingHorizontal: space.margin, alignItems: "center", justifyContent: "center" }}
          >
            <Text style={{ fontSize: 15, fontWeight: "700", color: "#ffffff" }}>Colar aqui</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
