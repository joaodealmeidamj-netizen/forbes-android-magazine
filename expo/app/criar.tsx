import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system/legacy";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ScreenTop } from "@/components/ScreenTop";
import * as api from "@/lib/api.gen";
import { useAnonymousAba } from "@/lib/abas";
import { glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { type Community, errorText, fail } from "@/lib/social";
import { space } from "@/lib/theme";

const BLUE = "#4b5be0";
type Kind = "photo" | "question" | "article";
const KINDS: { id: Kind; label: string; hint: string }[] = [
  { id: "photo", label: "Publicação", hint: "Uma foto com texto" },
  { id: "question", label: "Pergunta", hint: "Pergunta às pessoas" },
  { id: "article", label: "Artigo", hint: "Um texto mais longo" },
];
const MIMES = ["image/jpeg", "image/png", "image/webp"] as const;
type Mime = (typeof MIMES)[number];
type Picked = { uri: string; mime: Mime; size: number };

/** Publish a photo, a question or an article, alone or in a community the person belongs to. */
export default function CreateScreen() {
  const c = useSurface();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ community?: string; communityName?: string; kind?: string }>();
  const [kind, setKind] = useState<Kind>(KINDS.find((k) => k.id === params.kind)?.id ?? "photo");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [image, setImage] = useState<Picked | null>(null);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [community, setCommunity] = useState<string | null>(params.community ?? null);
  const [anonymous, setAnonymous] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // Only the communities the person belongs to: the server accepts posts from members only.
  useEffect(() => {
    api
      .listCommunities()
      .then((r) => setCommunities(r.communities.filter((x) => x.joined)))
      .catch(() => {});
  }, []);

  const pick = async () => {
    setProblem(null);
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1, allowsMultipleSelection: false }).catch(() => null);
    const asset = result && !result.canceled ? result.assets[0] : null;
    if (!asset) return;
    const mime = MIMES.find((m) => m === asset.mimeType);
    if (!mime) return setProblem("Escolhe uma imagem JPEG, PNG ou WebP.");
    const size = asset.fileSize ?? (await FileSystem.getInfoAsync(asset.uri).then((i) => (i.exists ? i.size : 0)).catch(() => 0));
    if (size > 5 * 1024 * 1024) return setProblem("A imagem pode ter no máximo 5 MB.");
    setImage({ uri: asset.uri, mime, size: size || 1 });
  };

  const needsTitle = kind !== "photo";
  // Anonymous is for forums and questions; a photo is always shown with its name.
  const canBeAnonymous = kind !== "photo";
  // In an anonymous aba everything is published as "Anónimo", and a photo, which always shows who made it, is not.
  const inAnon = useAnonymousAba();
  const ready = !busy && (kind === "photo" ? image !== null : title.trim().length > 0);

  const publish = async () => {
    if (!ready) return;
    if (inAnon && kind === "photo") return setProblem("Fotografias mostram sempre quem as publicou. Numa aba anónima publica uma pergunta ou um artigo.");
    setBusy(true);
    setProblem(null);
    try {
      let imagePath: string | undefined;
      if (image) {
        const ticket = await api.createPostImage({ mime: image.mime, size: image.size });
        const sent = await FileSystem.uploadAsync(ticket.url, image.uri, {
          httpMethod: "PUT",
          uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
          headers: { "content-type": image.mime, "x-upsert": "false" },
        });
        if (sent.status >= 300) throw new Error("upload");
        imagePath = ticket.path;
      }
      await api.createPost({ type: kind, ...(needsTitle ? { title: title.trim() } : title.trim() ? { title: title.trim() } : {}), text: text.trim(), ...(imagePath ? { imagePath } : {}), ...(community ? { communityId: community } : {}), anonymous: canBeAnonymous && (anonymous || inAnon) });
      router.back();
    } catch (e) {
      setProblem(errorText(e));
      fail("Não foi possível publicar", e);
    } finally {
      setBusy(false);
    }
  };

  const input = { backgroundColor: c.card, borderRadius: 16, paddingHorizontal: space.inset, paddingVertical: space.item, fontSize: 16, color: c.text } as const;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: c.page }}>
      <ScreenTop
        title="Criar"
        right={
          <Pressable accessibilityRole="button" accessibilityState={{ disabled: !ready }} disabled={!ready} onPress={() => { tick(); void publish(); }} style={{ backgroundColor: ready ? BLUE : c.search, borderRadius: 18, minHeight: 40, minWidth: 92, paddingHorizontal: space.inset, alignItems: "center", justifyContent: "center" }}>
            {busy ? <ActivityIndicator color="#ffffff" /> : <Text style={{ fontSize: 15, fontWeight: "700", color: ready ? "#ffffff" : c.muted }}>Publicar</Text>}
          </Pressable>
        }
      />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: space.margin, paddingBottom: insets.bottom + space.group, gap: space.item }}>
        <View style={{ flexDirection: "row", gap: space.stack }}>
          {KINDS.map((k) => (
            <Pressable key={k.id} accessibilityRole="button" accessibilityState={{ selected: kind === k.id }} onPress={() => { tick(); setKind(k.id); }} style={{ flex: 1, borderRadius: 16, padding: space.item, backgroundColor: kind === k.id ? BLUE : c.card }}>
              <Text style={{ fontSize: 14, fontWeight: "700", color: kind === k.id ? "#ffffff" : c.text }}>{k.label}</Text>
              <Text style={{ fontSize: 11, marginTop: 2, color: kind === k.id ? "#ffffffcc" : c.muted }}>{k.hint}</Text>
            </Pressable>
          ))}
        </View>

        <TextInput value={title} onChangeText={setTitle} maxLength={120} placeholder={kind === "question" ? "A tua pergunta" : kind === "article" ? "Título do artigo" : "Título (opcional)"} placeholderTextColor={c.muted} style={{ ...input, fontWeight: "600" }} />
        <TextInput value={text} onChangeText={setText} maxLength={5000} multiline placeholder={kind === "question" ? "Explica melhor, se quiseres" : kind === "article" ? "Escreve o artigo" : "O que queres dizer sobre esta imagem?"} placeholderTextColor={c.muted} style={{ ...input, minHeight: kind === "article" ? 220 : 110, textAlignVertical: "top" }} />

        {image ? (
          <View>
            <Image source={{ uri: image.uri }} contentFit="cover" style={{ width: "100%", aspectRatio: 4 / 3, borderRadius: 16, backgroundColor: c.search }} />
            <Pressable accessibilityRole="button" accessibilityLabel="Tirar a imagem" onPress={() => setImage(null)} style={{ position: "absolute", top: space.stack, right: space.stack, width: 36, height: 36, borderRadius: 18, backgroundColor: "#000000aa", alignItems: "center", justifyContent: "center" }}>
              <SymbolView name={glyph("xmark", "close")} size={18} tintColor="#ffffff" />
            </Pressable>
          </View>
        ) : (
          <Pressable accessibilityRole="button" onPress={() => void pick()} style={{ flexDirection: "row", alignItems: "center", gap: space.item, backgroundColor: c.card, borderRadius: 16, padding: space.inset }}>
            <SymbolView name={glyph("photo", "image")} size={24} tintColor={BLUE} />
            <Text style={{ fontSize: 16, fontWeight: "600", color: c.text }}>{kind === "photo" ? "Escolher imagem" : "Juntar uma imagem (opcional)"}</Text>
          </Pressable>
        )}

        {communities.length > 0 ? (
          <View style={{ gap: space.stack }}>
            <Text style={{ fontSize: 13, fontWeight: "600", color: c.muted }}>Onde publicar</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.stack }}>
              {[{ id: null as string | null, name: "Para toda a gente" }, ...communities].map((x) => (
                <Pressable key={x.id ?? "all"} accessibilityRole="button" accessibilityState={{ selected: community === x.id }} onPress={() => { tick(); setCommunity(x.id); }} style={{ borderRadius: 16, paddingHorizontal: space.item, minHeight: 36, alignItems: "center", justifyContent: "center", backgroundColor: community === x.id ? c.text : c.card }}>
                  <Text style={{ fontSize: 13, fontWeight: "600", color: community === x.id ? c.page : c.muted }}>{x.id ? `/${x.name}` : x.name}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        {canBeAnonymous ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.item, backgroundColor: c.card, borderRadius: 16, padding: space.inset }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 16, fontWeight: "600", color: c.text }}>Publicar como anónimo</Text>
              <Text style={{ fontSize: 13, color: c.muted, marginTop: 2 }}>
                {anonymous || inAnon ? "Os outros veem “Anónimo”. A Omnia guarda quem publicou, só para tratar abusos." : "Os outros veem o nome que escolheste. O teu telefone e o teu ID Omnia nunca aparecem."}
              </Text>
            </View>
            <Switch accessibilityLabel="Publicar como anónimo" disabled={inAnon} value={anonymous || inAnon} onValueChange={(v) => { tick(); setAnonymous(v); }} />
          </View>
        ) : null}

        {problem ? <Text style={{ fontSize: 14, color: "#e5484d" }}>{problem}</Text> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
