import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { useAccount } from "@/lib/account";

import Animated from "react-native-reanimated";

import { withFx } from "@/lib/actionFx";
import { rowFx } from "@/lib/rowFx";
import { type CloudFile, cloudErrorText, cloudFileUrl, refreshCloud, removeCloudFile, shortDate, useCloud } from "@/lib/cloud";
import { cloudFolderOptions, newCloudFolder } from "@/lib/cloudUi";
import { glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { showPanel } from "@/lib/panel";
import { bytesText, friendly, openWithApp, storageAvailable } from "@/lib/storage";
import { useTabInsets } from "@/lib/tabInsets";
import { space, useAppColorScheme } from "@/lib/theme";
import { localCopy, transferToPhone } from "@/lib/transfer";

const icons = {
  back: glyph("chevron.left", "arrow_back"),
  folder: glyph("folder.fill", "folder"),
  more: glyph("ellipsis", "more_horiz"),
  chevron: glyph("chevron.right", "chevron_right"),
  empty: glyph("icloud.and.arrow.up", "cloud_upload"),
  trash: glyph("trash", "delete"),
};

function kindOf(file: CloudFile) {
  const mime = file.mime ?? "";
  if (mime.startsWith("image/")) return { color: "#f0a020", symbol: glyph("photo.fill", "image") };
  if (mime.startsWith("video/")) return { color: "#e5484d", symbol: glyph("video.fill", "videocam") };
  if (mime.startsWith("audio/")) return { color: "#8275e0", symbol: glyph("music.note", "music_note") };
  return { color: "#2f86de", symbol: glyph("doc.text.fill", "description") };
}

// Files moved from the phone to the cloud, kept in the folders the person chose.
export default function TransferredScreen() {
  const { pasta } = useLocalSearchParams<{ pasta?: string }>();
  const insets = useTabInsets();
  const c = useSurface();
  const dark = useAppColorScheme() === "dark";
  const blue = dark ? "#74b0ff" : "#1d6fe0";
  const { folders, files } = useCloud();
  const { signedIn } = useAccount();
  // What another phone of the same account saved shows up when this page opens.
  useFocusEffect(useCallback(() => void refreshCloud(), []));
  const folder = pasta ? folders.find((f) => f.id === pasta) : undefined;
  const card = { backgroundColor: c.card, borderRadius: 22 } as const;
  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));

  const open = async (file: CloudFile) => {
    const mime = file.mime ?? "";
    const tipo = mime.startsWith("image/") ? "foto" : mime.startsWith("video/") ? "video" : mime.startsWith("audio/") ? "musica" : null;
    try {
      // Photos, videos and songs of the cloud open in the Starbook's own readers, like the ones of the phone.
      if (tipo) {
        const uri = await cloudFileUrl(file).catch((e) => {
          throw new Error(cloudErrorText(e));
        });
        router.push({ pathname: "/ver/[tipo]", params: { tipo, uri, name: file.name, date: shortDate(file.at) } });
        return;
      }
      if (!storageAvailable) return;
      openWithApp(await localCopy(file), file.mime);
    } catch (e) {
      showPanel({ icon: icons.trash, title: "Não foi possível abrir", text: friendly(e) });
    }
  };

  const options = (file: CloudFile) =>
    showPanel({
      icon: kindOf(file).symbol,
      title: file.name,
      text: `${bytesText(file.size)} · ${shortDate(file.at)}`,
      choices: [
        { label: "Transferir para o telefone", onPress: () => void transferToPhone(file) },
        {
          label: "Eliminar da nuvem",
          danger: true,
          onPress: () =>
            showPanel({
              icon: icons.trash,
              title: "Eliminar da nuvem?",
              text: `"${file.name}" é apagado da nuvem. A cópia que tiveres no telefone não é afetada.`,
              choices: [{ label: "Eliminar", danger: true, onPress: () => void withFx("delete", file.name, 1, async () => {}).then(() => removeCloudFile(file.id)) }],
            }),
        },
      ],
    });

  const inside = folder ? files.filter((f) => f.folderId === folder.id) : [];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.page }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingTop: insets.top + space.stack, paddingBottom: insets.bottom + space.group, paddingHorizontal: space.margin }}
    >
      <Pressable accessibilityRole="button" accessibilityLabel="Voltar" onPress={back} style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: c.search, alignItems: "center", justifyContent: "center" }}>
        <SymbolView name={icons.back} size={24} tintColor={c.text} />
      </Pressable>
      <Text accessibilityRole="header" numberOfLines={1} style={{ fontSize: 30, fontWeight: "700", color: c.text, marginTop: space.item }}>
        {folder ? folder.name : "Ficheiros transferidos"}
      </Text>
      <Text style={{ fontSize: 15, color: c.muted, marginTop: space.stack }}>
        {folder ? "Os ficheiros desta pasta da nuvem." : "Os ficheiros que passaste do telefone para a nuvem, na pasta que escolheste."}
      </Text>

      {!folder ? (
        <>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              tick();
              newCloudFolder();
            }}
            style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.stack, minHeight: 52, borderRadius: 26, backgroundColor: blue, marginTop: space.margin }}
          >
            <SymbolView name={glyph("folder.badge.plus", "create_new_folder")} size={22} tintColor={dark ? "#0d0d0d" : "#ffffff"} />
            <Text style={{ fontSize: 16, fontWeight: "700", color: dark ? "#0d0d0d" : "#ffffff" }}>Nova pasta</Text>
          </Pressable>

          <View style={{ ...card, marginTop: space.margin }}>
            {folders.length === 0 ? (
              <View style={{ alignItems: "center", padding: space.group }}>
                <SymbolView name={icons.empty} size={44} tintColor={c.muted} />
                <Text style={{ fontSize: 17, fontWeight: "700", color: c.text, marginTop: space.item }}>Ainda sem pastas</Text>
                <Text style={{ fontSize: 14, color: c.muted, textAlign: "center", marginTop: space.stack }}>
                  Cria uma pasta aqui, ou escolhe Transferir para a nuvem num vídeo, fotografia ou ficheiro do telefone.
                </Text>
              </View>
            ) : (
              folders.map((f, i) => {
                const count = files.filter((file) => file.folderId === f.id).length;
                return (
                  <Pressable
                    key={f.id}
                    accessibilityRole="button"
                    accessibilityLabel={f.name}
                    onPress={() => {
                      tick();
                      router.push({ pathname: "/transferidos", params: { pasta: f.id } });
                    }}
                    style={{ flexDirection: "row", alignItems: "center", gap: space.inset, minHeight: 68, paddingLeft: space.inset, borderTopWidth: i ? 1 : 0, borderTopColor: c.search }}
                  >
                    <SymbolView name={icons.folder} size={32} tintColor="#5b8def" />
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: "600", color: c.text }}>{f.name}</Text>
                      <Text style={{ fontSize: 13, color: c.muted, marginTop: 2 }}>{count === 0 ? "Vazia" : `${count} ${count === 1 ? "ficheiro" : "ficheiros"}`}</Text>
                    </View>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Opções de ${f.name}`} onPress={() => { tick(); cloudFolderOptions(f); }} hitSlop={8} style={{ padding: space.item }}>
                      <SymbolView name={icons.more} size={22} tintColor={c.text} />
                    </Pressable>
                  </Pressable>
                );
              })
            )}
          </View>
        </>
      ) : (
        <View style={{ ...card, marginTop: space.margin }}>
          {inside.length === 0 ? (
            <View style={{ alignItems: "center", padding: space.group }}>
              <SymbolView name={icons.empty} size={44} tintColor={c.muted} />
              <Text style={{ fontSize: 17, fontWeight: "700", color: c.text, marginTop: space.item }}>Pasta vazia</Text>
              <Text style={{ fontSize: 14, color: c.muted, textAlign: "center", marginTop: space.stack }}>
                Escolhe esta pasta quando usares Transferir para a nuvem.
              </Text>
            </View>
          ) : (
            inside.map((file, i) => {
              const look = kindOf(file);
              return (
                <Animated.View key={file.id} {...rowFx}>
<Pressable
                                    accessibilityRole="button"
                  accessibilityLabel={file.name}
                  onPress={() => void open(file)}
                  style={{ flexDirection: "row", alignItems: "center", gap: space.inset, minHeight: 68, paddingLeft: space.inset, borderTopWidth: i ? 1 : 0, borderTopColor: c.search }}
                >
                  <SymbolView name={look.symbol} size={30} tintColor={look.color} />
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: "500", color: c.text }}>{file.name}</Text>
                    <Text numberOfLines={1} style={{ fontSize: 13, color: c.muted, marginTop: 2 }}>{bytesText(file.size)} · {shortDate(file.at)}</Text>
                  </View>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Opções de ${file.name}`} onPress={() => { tick(); options(file); }} hitSlop={8} style={{ padding: space.item }}>
                    <SymbolView name={icons.more} size={22} tintColor={c.text} />
                  </Pressable>
                </Pressable>
</Animated.View>
              );
            })
          )}
        </View>
      )}

      {/* Where the files are. */}
      <Text style={{ fontSize: 13, color: c.muted, marginTop: space.margin }}>
        {signedIn
          ? "Estes ficheiros ficam guardados na tua conta Starbook, com 500 MB grátis, e aparecem em qualquer telefone onde entrares."
          : "Entra na tua conta Starbook, no Perfil, para guardares ficheiros na nuvem. Cada conta tem 500 MB grátis."}
      </Text>
    </ScrollView>
  );
}
