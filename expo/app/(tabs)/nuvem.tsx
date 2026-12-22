import { router, useFocusEffect } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { FolderArt } from "@/components/FileArt";
import { refreshCloud, useCloud } from "@/lib/cloud";
import { cloudFolderOptions, newCloudFolder } from "@/lib/cloudUi";
import { folders, glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { showInfo } from "@/lib/panel";
import { needsAccount } from "@/lib/transfer";
import { freeBytes, fullness, spaceText, usedBytes } from "@/lib/quota";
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
  const { folders: mine, files, sent } = useCloud();
  // What another phone of the same account saved shows up when this page opens.
  useFocusEffect(useCallback(() => void refreshCloud(), []));
  const dark = useAppColorScheme() === "dark";
  const blue = dark ? "#74b0ff" : "#1d6fe0";
  const card = { backgroundColor: c.card, borderRadius: 22 } as const;
  const options = [
    { title: "Ficheiros partilhados", subtitle: sent.length ? `${sent.length} ${sent.length === 1 ? "envio" : "envios"} · entre amigos` : "Partilhados entre amigos", icon: glyph("person.2.fill", "group"), color: blue, href: "/partilhado" },
    { title: "Ficheiros transferidos", subtitle: files.length ? `${files.length} ${files.length === 1 ? "ficheiro" : "ficheiros"} · nas tuas pastas` : "Do telefone para a nuvem", icon: glyph("icloud.and.arrow.up", "cloud_upload"), color: "#1a9e6e", href: "/transferidos" },
    { title: "Ficheiros do telefone", subtitle: "Escolhe no telefone o que levar para a nuvem", icon: glyph("iphone", "smartphone"), color: "#2f86de", href: "/ficheiros" },
    { title: "Gmail guardados", subtitle: "Só o que guardares do Gmail", icon: glyph("envelope.fill", "mail"), color: "#e5484d", href: "/gmail" },
    { title: "Amigos", subtitle: "Procura quem está na nuvem", icon: glyph("person.crop.circle.badge.plus", "person_search"), color: "#8275e0", href: "/amigos" },
  ] as const;
  const used = usedBytes(files);
  const full = fullness(used);
  const bar = full >= 0.9 ? "#e5484d" : blue;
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

      <View
        accessible
        accessibilityLabel={`Espaço da nuvem: ${spaceText(used)} de 500 MB usados, ${spaceText(freeBytes(used))} livres`}
        style={{ ...card, marginTop: space.margin, padding: space.inset }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.item }}>
          <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: blue + "22", alignItems: "center", justifyContent: "center" }}>
            <SymbolView name={glyph("externaldrive.fill", "database")} size={24} tintColor={blue} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, fontWeight: "700", color: c.text }}>500 MB grátis</Text>
            <Text numberOfLines={1} style={{ fontSize: 13, color: c.muted, marginTop: 2 }}>O espaço da tua conta na nuvem</Text>
          </View>
        </View>
        <View style={{ height: 8, borderRadius: 4, backgroundColor: c.search, marginTop: space.inset, overflow: "hidden" }}>
          <View style={{ width: `${Math.max(used > 0 ? 2 : 0, full * 100)}%`, height: 8, borderRadius: 4, backgroundColor: bar }} />
        </View>
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: space.stack }}>
          <Text style={{ fontSize: 13, fontWeight: "600", color: c.text }}>{spaceText(used)} de 500 MB usados</Text>
          <Text style={{ fontSize: 13, color: c.muted }}>{spaceText(freeBytes(used))} livres</Text>
        </View>
      </View>

      <View style={{ ...card, marginTop: space.item }}>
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
              onPress={() => { tick(); router.push({ pathname: "/transferidos", params: { pasta: folder.id } }); }}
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
          if (needsAccount()) showInfo("carregar");
        }}
        style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.stack, minHeight: 56, borderRadius: 28, backgroundColor: blue, marginTop: space.margin }}
      >
        <SymbolView name={glyph("square.and.arrow.up", "upload")} size={22} tintColor={dark ? "#0d0d0d" : "#ffffff"} />
        <Text style={{ fontSize: 16, fontWeight: "700", color: dark ? "#0d0d0d" : "#ffffff" }}>Carregar ficheiros</Text>
      </Pressable>
    </ScrollView>
  );
}
