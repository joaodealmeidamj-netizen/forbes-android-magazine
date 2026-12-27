import * as FileSystem from "expo-file-system/legacy";
import { Image } from "expo-image";
import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/components/Avatar";
import { useAccount } from "@/lib/account";
import * as api from "@/lib/api.gen";
import { useAnonymousAba } from "@/lib/abas";
import { useAvatar } from "@/lib/avatar";
import { glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { errorText, fail } from "@/lib/social";
import { space } from "@/lib/theme";

const BLUE = "#4b5be0";
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_TEXT = 5000;
const SUPPORTED = ["image/jpeg", "image/png", "image/webp"];

type Picked = { uri: string; width: number };

/**
 * Makes the picture ready to publish: at most 2048 px wide, as JPEG. Phone pictures often pass the 5 MB the server
 * accepts, and this also gives a plain file the upload can read.
 */
async function prepare(file: Picked): Promise<{ uri: string; size: number }> {
  const shrink = file.width > 2048 ? [{ resize: { width: 2048 } }] : [];
  for (const compress of [0.85, 0.6, 0.4]) {
    const made = await ImageManipulator.manipulateAsync(file.uri, shrink, { compress, format: ImageManipulator.SaveFormat.JPEG });
    const info = await FileSystem.getInfoAsync(made.uri);
    const size = info.exists ? info.size : 0;
    if (size > 0 && size <= MAX_BYTES) return { uri: made.uri, size };
  }
  throw new Error("Esta imagem é demasiado grande. Escolhe outra.");
}

/** The server needs a title for a post without a photo, so it is the first line of the text; the feed does not repeat it. */
const titleOf = (text: string) => {
  const line = (text.split("\n")[0] ?? "").trim();
  return line.length > 120 ? `${line.slice(0, 119).trimEnd()}…` : line;
};

/**
 * A new post, as on X: write, and add a photo if you want. Text alone or text with a photo, for everyone to see.
 */
export default function NewPostScreen() {
  const c = useSurface();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ community?: string; communityName?: string }>();
  const { account } = useAccount();
  const avatar = useAvatar();
  // In an anonymous aba everything goes out as "Anónimo"; a photo always shows who made it, so it cannot be sent there.
  const inAnon = useAnonymousAba();
  const [text, setText] = useState("");
  const [image, setImage] = useState<Picked | null>(null);
  const [anonymous, setAnonymous] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));
  const hasText = text.trim().length > 0;
  const canPublish = !busy && (hasText || image !== null) && !(image && inAnon);
  const left = MAX_TEXT - text.length;

  const pick = async () => {
    setProblem(null);
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1, allowsMultipleSelection: false }).catch(() => null);
    const asset = result && !result.canceled ? result.assets[0] : null;
    if (!asset) return;
    if (asset.mimeType && !SUPPORTED.includes(asset.mimeType)) return setProblem("Escolhe uma imagem JPEG, PNG ou WebP.");
    setImage({ uri: asset.uri, width: asset.width });
  };

  const publish = async () => {
    if (!canPublish) return;
    setBusy(true);
    setProblem(null);
    try {
      const body = text.trim();
      const community = params.community ? { communityId: params.community } : {};
      if (image) {
        const ready = await prepare(image);
        const ticket = await api.createPostImage({ mime: "image/jpeg", size: ready.size });
        const sent = await FileSystem.uploadAsync(ticket.url, ready.uri, {
          httpMethod: "PUT",
          uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
          headers: { "content-type": "image/jpeg", "x-upsert": "false" },
        });
        if (sent.status >= 300) throw new Error("upload");
        await api.createPost({ type: "photo", text: body, imagePath: ticket.path, ...community, anonymous: false });
      } else {
        await api.createPost({ type: "article", title: titleOf(body), text: body, ...community, anonymous: anonymous || inAnon });
      }
      close();
    } catch (e) {
      setProblem(errorText(e));
      fail("Não foi possível publicar", e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: c.page }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: insets.top + space.stack, paddingHorizontal: space.margin, paddingBottom: space.stack }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Fechar" disabled={busy} onPress={() => { tick(); close(); }} hitSlop={10} style={{ width: 44, height: 44, justifyContent: "center" }}>
          <SymbolView name={glyph("xmark", "close")} size={26} tintColor={c.text} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Publicar"
          accessibilityState={{ disabled: !canPublish }}
          disabled={!canPublish}
          onPress={() => { tick(); void publish(); }}
          style={{ backgroundColor: canPublish ? BLUE : c.search, borderRadius: 20, minHeight: 38, minWidth: 96, paddingHorizontal: space.margin, alignItems: "center", justifyContent: "center" }}
        >
          {busy ? <ActivityIndicator color="#ffffff" /> : <Text style={{ fontSize: 16, fontWeight: "700", color: canPublish ? "#ffffff" : c.muted }}>Publicar</Text>}
        </Pressable>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: space.margin, paddingBottom: space.group }}>
        <View style={{ flexDirection: "row", gap: space.item }}>
          <Avatar name={account?.name ?? "?"} url={avatar} anonymous={inAnon || anonymous} size={44} />
          <View style={{ flex: 1 }}>
            {params.community ? <Text style={{ fontSize: 14, fontWeight: "600", color: BLUE, marginBottom: 4 }}>em /{params.communityName ?? "comunidade"}</Text> : null}
            <TextInput
              autoFocus
              multiline
              value={text}
              onChangeText={setText}
              maxLength={MAX_TEXT}
              placeholder="O que queres partilhar?"
              placeholderTextColor={c.muted}
              accessibilityLabel="Texto da publicação"
              textAlignVertical="top"
              style={{ minHeight: 110, fontSize: 18, lineHeight: 26, color: c.text, paddingTop: 8 }}
            />
            {image ? (
              <View style={{ marginTop: space.item }}>
                <Image source={{ uri: image.uri }} contentFit="cover" accessibilityLabel="Foto escolhida" style={{ width: "100%", aspectRatio: 4 / 3, borderRadius: 16, backgroundColor: c.search }} />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Tirar a foto"
                  disabled={busy}
                  onPress={() => { tick(); setImage(null); }}
                  hitSlop={8}
                  style={{ position: "absolute", top: 8, right: 8, width: 32, height: 32, borderRadius: 16, backgroundColor: "rgba(0,0,0,0.65)", alignItems: "center", justifyContent: "center" }}
                >
                  <SymbolView name={glyph("xmark", "close")} size={16} tintColor="#ffffff" />
                </Pressable>
              </View>
            ) : null}
            {problem ? <Text accessibilityRole="alert" style={{ fontSize: 14, color: "#d64545", marginTop: space.item }}>{problem}</Text> : null}
            {image && inAnon ? <Text style={{ fontSize: 14, color: "#d64545", marginTop: space.item }}>Uma foto mostra sempre quem a publicou. Sai da aba anónima para a publicares.</Text> : null}
          </View>
        </View>
      </ScrollView>

      {/* Under the text, as on X: add a photo on the left, how much is left on the right. */}
      <View style={{ borderTopWidth: 1, borderTopColor: c.search, backgroundColor: c.page, paddingHorizontal: space.margin, paddingTop: space.stack, paddingBottom: insets.bottom + space.stack }}>
        {!image ? (
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingBottom: space.stack }}>
            <Text style={{ fontSize: 14, color: c.muted }}>Publicar como anónimo</Text>
            <Switch accessibilityLabel="Publicar como anónimo" disabled={inAnon || busy} value={anonymous || inAnon} onValueChange={(v) => { tick(); setAnonymous(v); }} />
          </View>
        ) : null}
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.inset }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Adicionar foto" disabled={busy} onPress={() => { tick(); void pick(); }} hitSlop={8} style={{ width: 44, height: 44, justifyContent: "center" }}>
            <SymbolView name={glyph("photo", "image")} size={26} tintColor={BLUE} />
          </Pressable>
          <View style={{ flex: 1 }} />
          {left <= 200 ? <Text style={{ fontSize: 14, fontWeight: "600", color: left <= 20 ? "#d64545" : c.muted }}>{left}</Text> : null}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
