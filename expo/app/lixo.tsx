import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { FlatList, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FileSkeleton } from "@/components/FileSkeleton";
import { Loading } from "@/components/Loading";
import { lookOf } from "@/lib/fileLook";
import { glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { showPanel } from "@/lib/panel";
import { bytesText, friendly } from "@/lib/storage";
import { space } from "@/lib/theme";
import Animated from "react-native-reanimated";

import { rowFx } from "@/lib/rowFx";
import { withFx } from "@/lib/actionFx";
import { daysLeft, deleteForever, restoreFromTrash, TRASH_DAYS, type TrashItem, useTrash } from "@/lib/trash";

const icons = {
  back: glyph("chevron.left", "arrow_back"),
  trash: glyph("trash", "delete"),
  restore: glyph("arrow.uturn.backward", "restore_from_trash"),
  warning: glyph("exclamationmark.triangle", "warning"),
};

const parentName = (path: string) => {
  const parent = path.slice(0, path.lastIndexOf("/"));
  return parent.slice(parent.lastIndexOf("/") + 1) || "Armazenamento interno";
};

/** The trash: what was deleted waits here for 30 days, and can be put back. */
export default function LixoScreen() {
  const c = useSurface();
  const insets = useSafeAreaInsets();
  const { items, reload } = useTrash();

  const run = async (job: () => Promise<unknown>) => {
    try {
      await job();
    } catch (e) {
      showPanel({ icon: icons.warning, title: "Não foi possível concluir", text: friendly(e) });
    }
    reload();
  };

  const menu = (item: TrashItem) => {
    tick();
    showPanel({
      icon: icons.trash,
      title: item.name,
      text: `Eliminado há ${Math.floor((Date.now() - item.trashedAt) / 86400000)} dias. Desaparece em ${daysLeft(item)} dias.`,
      choices: [
        {
          label: "Restaurar",
          onPress: () =>
            run(async () => {
              const folder = await withFx("restore", item.name, 1, () => restoreFromTrash(item));
              showPanel({ icon: icons.restore, title: "Restaurado", text: `"${item.name}" voltou para ${parentName(`${folder}/x`)}.` });
            }),
        },
        { label: "Eliminar para sempre", danger: true, onPress: () => run(() => withFx("delete", item.name, 1, () => deleteForever([item]))) },
      ],
    });
  };

  const empty = () =>
    showPanel({
      icon: icons.trash,
      title: "Esvaziar o caixote?",
      text: "Tudo o que está aqui desaparece do telefone e não se pode recuperar.",
      choices: [{ label: "Esvaziar", danger: true, onPress: () => run(() => withFx("delete", "o caixote", (items ?? []).length, () => deleteForever(items ?? []))) }],
    });

  const round = { width: 46, height: 46, borderRadius: 23, backgroundColor: c.search, alignItems: "center", justifyContent: "center" } as const;

  return (
    <View style={{ flex: 1, backgroundColor: c.card }}>
      <FlatList
        data={items ?? []}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{ paddingTop: insets.top + space.stack, paddingBottom: insets.bottom + space.group, paddingHorizontal: space.margin }}
        ListHeaderComponent={
          <View style={{ marginBottom: space.stack }}>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Pressable accessibilityRole="button" accessibilityLabel="Voltar" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} style={round}>
                <SymbolView name={icons.back} size={24} tintColor={c.text} />
              </Pressable>
              <View style={{ flex: 1 }} />
              {items && items.length > 0 ? (
                <Pressable accessibilityRole="button" onPress={empty} style={{ paddingHorizontal: space.inset, minHeight: 46, justifyContent: "center" }}>
                  <Text style={{ fontSize: 16, fontWeight: "600", color: "#d64545" }}>Esvaziar</Text>
                </Pressable>
              ) : null}
            </View>
            <Text accessibilityRole="header" style={{ fontSize: 30, fontWeight: "700", color: c.text, marginTop: space.stack }}>
              Caixote do lixo
            </Text>
            <Text style={{ fontSize: 14, color: c.muted, marginTop: 4 }}>O que eliminas fica aqui {TRASH_DAYS} dias. Depois desaparece para sempre.</Text>
          </View>
        }
        ListEmptyComponent={
          items === null ? (
            <FileSkeleton count={6} />
          ) : (
            <View style={{ alignItems: "center", paddingVertical: space.pause }}>
              <SymbolView name={icons.trash} size={56} tintColor={c.muted} />
              <Text style={{ fontSize: 18, fontWeight: "700", color: c.text, marginTop: space.inset }}>O caixote está vazio</Text>
            </View>
          )
        }
        renderItem={({ item }) => {
          const look = lookOf({ mime: null, isDirectory: item.isDirectory });
          return (
            <Animated.View {...rowFx}>
<Pressable accessibilityRole="button" accessibilityLabel={item.name} onPress={() => menu(item)} style={{ flexDirection: "row", alignItems: "center", gap: space.inset, minHeight: 64 }}>
              <View style={{ width: 46, height: 46, borderRadius: 12, backgroundColor: `${look.color}26`, alignItems: "center", justifyContent: "center" }}>
                <SymbolView name={look.symbol} size={22} tintColor={look.color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: "500", color: c.text }}>
                  {item.name}
                </Text>
                <Text numberOfLines={1} style={{ fontSize: 13, color: c.muted, marginTop: 2 }}>
                  {[parentName(item.original), item.isDirectory || item.size === 0 ? null : bytesText(item.size), `${daysLeft(item)} dias`].filter(Boolean).join(" · ")}
                </Text>
              </View>
            </Pressable>
</Animated.View>
          );
        }}
      />
    </View>
  );
}
