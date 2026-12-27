import * as FileSystem from "expo-file-system/legacy";
import { Image } from "expo-image";
import * as ImageManipulator from "expo-image-manipulator";
import { router, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, BackHandler, FlatList, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import * as api from "@/lib/api.gen";
import { type MediaFile, requestAccess, useDevice } from "@/lib/device";
import { useAnonymousAba } from "@/lib/abas";
import { glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { errorText, fail } from "@/lib/social";
import { space } from "@/lib/theme";

const BLUE = "#4b5be0";
const GAP = 2;
const COLUMNS = 4;
const MAX_BYTES = 5 * 1024 * 1024;
/** The server takes JPEG, PNG and WebP pictures. */
const SUPPORTED = /^(image\/(jpeg|png|webp)|)$/;
const EXTENSIONS = /\.(jpe?g|png|webp)$/i;

const isSupported = (file: MediaFile) => (file.mime ? SUPPORTED.test(file.mime) : EXTENSIONS.test(file.name));

/**
 * Makes the picture ready to publish: at most 2048 px wide, as JPEG. Phone pictures often pass the 5 MB the server
 * accepts, and this also gives a plain file the upload can read.
 */
async function prepare(file: MediaFile): Promise<{ uri: string; size: number }> {
  const shrink = file.width > 2048 ? [{ resize: { width: 2048 } }] : [];
  for (const compress of [0.85, 0.6, 0.4]) {
    const made = await ImageManipulator.manipulateAsync(file.uri, shrink, { compress, format: ImageManipulator.SaveFormat.JPEG });
    const info = await FileSystem.getInfoAsync(made.uri);
    const size = info.exists ? info.size : 0;
    if (size > 0 && size <= MAX_BYTES) return { uri: made.uri, size };
  }
  throw new Error("Esta imagem é demasiado grande. Escolhe outra.");
}

/**
 * A new post, in two steps like Instagram's: choose a picture from the phone's gallery, then write a description.
 * Questions and articles stay one tap away at the bottom.
 */
export default function NewPostScreen() {
  const c = useSurface();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const params = useLocalSearchParams<{ community?: string; communityName?: string }>();
  const device = useDevice();
  // A photo always shows who published it, so an anonymous aba cannot publish one.
  const inAnon = useAnonymousAba();
  const [chosen, setChosen] = useState<string | null>(null);
  const [step, setStep] = useState<"choose" | "write">("choose");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const photos = useMemo(() => device.photos.filter(isSupported).sort((a, b) => b.createdAt - a.createdAt), [device.photos]);
  const selected = photos.find((p) => p.id === chosen) ?? photos[0] ?? null;

  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));

  // The phone's back button goes from the description back to the pictures, not out of the page.
  useEffect(() => {
    if (step !== "write") return;
    const handler = BackHandler.addEventListener("hardwareBackPress", () => {
      if (busy) return true;
      setStep("choose");
      return true;
    });
    return () => handler.remove();
  }, [step, busy]);

  const publish = async () => {
    if (!selected || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const ready = await prepare(selected);
      const ticket = await api.createPostImage({ mime: "image/jpeg", size: ready.size });
      const sent = await FileSystem.uploadAsync(ticket.url, ready.uri, {
        httpMethod: "PUT",
        uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
        headers: { "content-type": "image/jpeg", "x-upsert": "false" },
      });
      if (sent.status >= 300) throw new Error("upload");
      await api.createPost({ type: "photo", text: text.trim(), imagePath: ticket.path, ...(params.community ? { communityId: params.community } : {}), anonymous: false });
      close();
    } catch (e) {
      setProblem(errorText(e));
      fail("Não foi possível publicar", e);
    } finally {
      setBusy(false);
    }
  };

  const others = [
    { kind: "question", label: "Pergunta" },
    { kind: "article", label: "Artigo" },
  ] as const;

  const cell = (width - GAP * (COLUMNS - 1)) / COLUMNS;
  const preview = Math.min(width, height * 0.42);

  const message = (text: string, action?: { label: string; onPress: () => void }) => (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: space.margin, gap: space.inset }}>
      <Text style={{ fontSize: 16, color: c.muted, textAlign: "center" }}>{text}</Text>
      {action ? (
        <Pressable accessibilityRole="button" onPress={action.onPress} style={{ backgroundColor: BLUE, borderRadius: 22, minHeight: 44, paddingHorizontal: space.margin, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontSize: 15, fontWeight: "700", color: "#ffffff" }}>{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );

  const top = (title: string, left: "close" | "back", button: string, enabled: boolean, onPress: () => void) => (
    <View style={{ flexDirection: "row", alignItems: "center", paddingTop: insets.top + space.stack, paddingHorizontal: space.margin, paddingBottom: space.stack, gap: space.item }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={left === "close" ? "Fechar" : "Voltar"}
        disabled={busy}
        onPress={() => {
          tick();
          if (left === "close") close();
          else setStep("choose");
        }}
        hitSlop={10}
        style={{ width: 44, height: 44, justifyContent: "center" }}
      >
        <SymbolView name={left === "close" ? glyph("xmark", "close") : glyph("chevron.left", "arrow_back")} size={26} tintColor={c.text} />
      </Pressable>
      <Text accessibilityRole="header" numberOfLines={1} style={{ flex: 1, fontSize: 20, fontWeight: "700", color: c.text }}>{title}</Text>
      <Pressable accessibilityRole="button" accessibilityState={{ disabled: !enabled || busy }} disabled={!enabled || busy} onPress={onPress} hitSlop={10} style={{ minHeight: 44, minWidth: 80, alignItems: "flex-end", justifyContent: "center" }}>
        {busy ? <ActivityIndicator color={BLUE} /> : <Text style={{ fontSize: 17, fontWeight: "700", color: enabled ? BLUE : c.muted }}>{button}</Text>}
      </Pressable>
    </View>
  );

  if (step === "write" && selected) {
    return (
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: c.page }}>
        {top("Nova publicação", "back", "Publicar", true, () => {
          tick();
          void publish();
        })}
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: space.margin, paddingBottom: insets.bottom + space.group, gap: space.inset }}>
          <View style={{ flexDirection: "row", gap: space.inset, alignItems: "flex-start" }}>
            <Image source={{ uri: selected.uri }} contentFit="cover" style={{ width: 88, height: 88, borderRadius: 12, backgroundColor: c.search }} />
            <TextInput
              autoFocus
              value={text}
              onChangeText={setText}
              maxLength={5000}
              multiline
              editable={!busy}
              placeholder="Escreve uma descrição…"
              placeholderTextColor={c.muted}
              style={{ flex: 1, minHeight: 88, fontSize: 16, color: c.text, textAlignVertical: "top", paddingTop: 0 }}
            />
          </View>
          {params.communityName ? <Text style={{ fontSize: 13, color: c.muted }}>Vai ser publicada em /{params.communityName}</Text> : null}
          {problem ? <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, color: "#e5484d" }}>{problem}</Text> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  let body;
  if (inAnon) body = message("Fotografias mostram sempre quem as publicou, por isso não se publicam numa aba anónima. Podes publicar uma pergunta ou um artigo.");
  else if (device.access === "unknown") body = message("Para escolheres uma imagem, a Omnia precisa de acesso às fotografias do telefone.", { label: "Permitir acesso", onPress: () => void requestAccess() });
  else if (device.access === "denied") body = message("O acesso às fotografias está desligado. Liga-o nas definições da Omnia.", { label: "Abrir definições", onPress: () => void Linking.openSettings() });
  else if (device.access === "unavailable") body = message("As fotografias do telefone só se veem na aplicação instalada.");
  else if (photos.length === 0) body = message("Ainda não há fotografias no telefone.");
  else {
    body = (
      <>
        <View style={{ width, height: preview, backgroundColor: c.card, alignItems: "center", justifyContent: "center" }}>
          {selected ? <Image source={{ uri: selected.uri }} contentFit="contain" style={{ width, height: preview }} /> : null}
        </View>
        <Text style={{ fontSize: 16, fontWeight: "700", color: c.text, paddingHorizontal: space.margin, paddingVertical: space.item }}>Recentes</Text>
        <FlatList
          data={photos}
          keyExtractor={(p) => p.id}
          numColumns={COLUMNS}
          columnWrapperStyle={{ gap: GAP }}
          contentContainerStyle={{ gap: GAP, paddingBottom: space.group }}
          initialNumToRender={24}
          windowSize={7}
          renderItem={({ item }) => {
            const on = item.id === selected?.id;
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={item.name}
                accessibilityState={{ selected: on }}
                onPress={() => {
                  tick();
                  setChosen(item.id);
                }}
                style={{ width: cell, height: cell }}
              >
                <Image source={{ uri: item.uri }} recyclingKey={item.key} contentFit="cover" style={{ width: cell, height: cell, backgroundColor: c.search }} />
                {on ? <View pointerEvents="none" style={{ ...absolute, borderWidth: 3, borderColor: BLUE, backgroundColor: "#ffffff55" }} /> : null}
              </Pressable>
            );
          }}
        />
      </>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.page }}>
      {top("Nova publicação", "close", "Seguinte", selected !== null && !inAnon, () => {
        tick();
        setStep("write");
      })}
      <View style={{ flex: 1 }}>{body}</View>
      {/* Like the choices at the bottom of Instagram's picker: a photo is the default, a question or an article the other two. */}
      <View style={{ flexDirection: "row", justifyContent: "center", gap: space.group, paddingTop: space.stack, paddingBottom: insets.bottom + space.stack, borderTopWidth: 1, borderTopColor: c.search }}>
        <Text style={{ fontSize: 14, fontWeight: "800", letterSpacing: 1.2, color: c.text }}>PUBLICAÇÃO</Text>
        {others.map((o) => (
          <Pressable
            key={o.kind}
            accessibilityRole="button"
            onPress={() => {
              tick();
              router.replace({ pathname: "/criar", params: { kind: o.kind, ...(params.community ? { community: params.community, communityName: params.communityName } : {}) } });
            }}
            hitSlop={8}
          >
            <Text style={{ fontSize: 14, fontWeight: "700", letterSpacing: 1.2, color: c.muted }}>{o.label.toUpperCase()}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const absolute = { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 } as const;
