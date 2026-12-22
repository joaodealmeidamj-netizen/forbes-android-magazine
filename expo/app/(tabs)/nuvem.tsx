import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Pressable, ScrollView, Text, View } from "react-native";

import { FolderArt } from "@/components/FileArt";
import { createCloudFolder, deleteCloudFolder, renameCloudFolder, type CloudFolder, useCloud } from "@/lib/cloud";
import { folders, glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { showInfo, showPanel } from "@/lib/panel";
import { useTabInsets } from "@/lib/tabInsets";
import { space, useAppColorScheme } from "@/lib/theme";

// The same folders as the Ficheiros page: same colors and symbols.
const art = {
  documentos: { color: "#2f86de", symbol: glyph("doc.text.fill", "description") },
  fotografias: { color: "#f0a020", symbol: glyph("photo.fill", "image") },
  videos: { color: "#e5484d", symbol: glyph("video.fill", "videocam") },
  musica: { color: "#8275e0", symbol: glyph("music.note", "music_note") },
} as const;

const newCloudFolder = () =>
  showPanel({
    icon: glyph("folder.badge.plus", "create_new_folder"),
    title: "Nova pasta na nuvem",
    text: "Esta pasta fica só na nuvem. Não aparece na página Ficheiros do telefone.",
    input: { placeholder: "Nome da pasta", label: "Criar pasta", onSubmit: createCloudFolder },
  });

const openCloudFolder = (folder: CloudFolder) =>
  showPanel({
    icon: glyph("folder", "folder"),
    title: folder.name,
    text: "Esta pasta está vazia. Vais poder guardar aqui ficheiros quando a Omnia Cloud estiver ligada.",
  });

const cloudFolderOptions = (folder: CloudFolder) =>
  showPanel({
    icon: glyph("folder", "folder"),
    title: folder.name,
    text: "O que queres fazer com esta pasta?",
    choices: [
      {
        label: "Mudar o nome",
        onPress: () =>
          showPanel({
            icon: glyph("square.and.pencil", "edit_square"),
            title: "Mudar o nome",
            text: "Escreve o novo nome da pasta.",
            input: { initial: folder.name, placeholder: "Nome da pasta", label: "Guardar", onSubmit: (name) => renameCloudFolder(folder.id, name) },
          }),
      },
      {
        label: "Eliminar",
        danger: true,
        onPress: () =>
          showPanel({
            icon: glyph("trash", "delete"),
            title: `Eliminar "${folder.name}"?`,
            text: "A pasta e o que tiver dentro são apagados da nuvem. Isto não se pode desfazer.",
            choices: [{ label: "Eliminar de vez", danger: true, onPress: () => deleteCloudFolder(folder.id) }],
          }),
      },
    ],
  });

export default function NuvemScreen() {
  const insets = useTabInsets();
  const c = useSurface();
  const { folders: mine, sent } = useCloud();
  const dark = useAppColorScheme() === "dark";
  const blue = dark ? "#74b0ff" : "#1d6fe0";
  const card = { backgroundColor: c.card, borderRadius: 22 } as const;
  const options = [
    { title: "Ficheiros partilhados", subtitle: sent.length ? `${sent.length} ${sent.length === 1 ? "envio" : "envios"} · entre amigos` : "Partilhados entre amigos", icon: glyph("person.2.fill", "group"), color: blue, href: "/partilhado" },
    { title: "Ficheiros transferidos", subtitle: "Do telefone para a nuvem", icon: glyph("icloud.and.arrow.up", "cloud_upload"), color: "#1a9e6e", href: "/transferidos" },
    { title: "Gmail guardados", subtitle: "Só o que guardares do Gmail", icon: glyph("envelope.fill", "mail"), color: "#e5484d", href: "/gmail" },
    { title: "Amigos", subtitle: "Procura quem está na nuvem", icon: glyph("person.crop.circle.badge.plus", "person_search"), color: "#8275e0", href: "/amigos" },
  ] as const;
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

      <View style={{ ...card, marginTop: space.margin }}>
        {options.map((option, i) => (
          <Pressable
            key={option.title}
            accessibilityRole="button"
            accessibilityLabel={option.title}
            onPress={() => {
              tick();
              router.push(option.href);
            }}
            style={{ flexDirection: "row", alignItems: "center", gap: space.inset, minHeight: 72, paddingHorizontal: space.inset, borderTopWidth: i ? 1 : 0, borderTopColor: c.search }}
          >
            <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: option.color + "22", alignItems: "center", justifyContent: "center" }}>
              <SymbolView name={option.icon} size={24} tintColor={option.color} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 16, fontWeight: "700", color: c.text }}>{option.title}</Text>
              <Text numberOfLines={1} style={{ fontSize: 13, color: c.muted, marginTop: 2 }}>{option.subtitle}</Text>
            </View>
            <SymbolView name={glyph("chevron.right", "chevron_right")} size={20} tintColor={c.muted} />
          </Pressable>
        ))}
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text accessibilityRole="header" style={title}>As minhas pastas</Text>
        <Pressable accessibilityRole="button" onPress={() => { tick(); newCloudFolder(); }} hitSlop={12} style={{ marginTop: space.group, marginBottom: space.item }}>
          <Text style={{ fontSize: 14, fontWeight: "600", color: blue }}>Nova pasta</Text>
        </Pressable>
      </View>
      <View style={card}>
        {mine.length === 0 ? (
          <Text style={{ fontSize: 15, color: c.muted, textAlign: "center", padding: space.group }}>
            Ainda não criaste pastas na nuvem
          </Text>
        ) : (
          mine.map((folder, i) => (
            <Pressable
              key={folder.id}
              accessibilityRole="button"
              accessibilityLabel={folder.name}
              onPress={() => { tick(); openCloudFolder(folder); }}
              style={{ flexDirection: "row", alignItems: "center", gap: space.inset, minHeight: 64, paddingLeft: space.inset, borderTopWidth: i ? 1 : 0, borderTopColor: c.search }}
            >
              <SymbolView name={glyph("folder.fill", "folder")} size={30} tintColor="#5b8def" />
              <Text numberOfLines={1} style={{ flex: 1, fontSize: 16, fontWeight: "500", color: c.text }}>{folder.name}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Opções de ${folder.name}`}
                onPress={() => { tick(); cloudFolderOptions(folder); }}
                hitSlop={8}
                style={{ padding: space.item }}
              >
                <SymbolView name={glyph("ellipsis", "more_horiz")} size={22} tintColor={c.text} />
              </Pressable>
            </Pressable>
          ))
        )}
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
        onPress={() => {
          tick();
          showInfo("carregar");
        }}
        style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.stack, minHeight: 56, borderRadius: 28, backgroundColor: blue, marginTop: space.margin }}
      >
        <SymbolView name={glyph("square.and.arrow.up", "upload")} size={22} tintColor={dark ? "#0d0d0d" : "#ffffff"} />
        <Text style={{ fontSize: 16, fontWeight: "700", color: dark ? "#0d0d0d" : "#ffffff" }}>Carregar ficheiros</Text>
      </Pressable>
    </ScrollView>
  );
}
