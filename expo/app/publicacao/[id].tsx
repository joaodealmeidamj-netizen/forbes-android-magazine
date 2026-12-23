import { router, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Loading } from "@/components/Loading";
import { PostCard } from "@/components/PostCard";
import { ScreenTop } from "@/components/ScreenTop";
import { timeAgo } from "@/lib/alerts";
import * as api from "@/lib/api.gen";
import { glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { showPanel } from "@/lib/panel";
import { errorText, fail, needsAccount, patchPost, type PostComment, usePost } from "@/lib/social";
import { space } from "@/lib/theme";

const GREEN = "#1a9e6e";

/** One post with its comments; on a question the comments are answers, and the author can mark the right one. */
export default function PostScreen() {
  const c = useSurface();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const post = usePost(id);
  const [comments, setComments] = useState<PostComment[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    try {
      setComments((await api.listComments({ id })).comments);
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
  }, [id]);
  useEffect(() => {
    void load();
  }, [load]);

  // The post was deleted from here or from another page.
  useEffect(() => {
    if (!post && comments !== null) router.back();
  }, [post, comments]);

  const send = async () => {
    const body = text.trim();
    if (!body || sending || !post || !needsAccount("comentar")) return;
    setSending(true);
    try {
      const made = await api.addComment({ id, text: body });
      setComments((old) => [...(old ?? []), made]);
      patchPost(id, { comments: post.comments + 1 });
      setText("");
    } catch (e) {
      fail("Não foi possível comentar", e);
    } finally {
      setSending(false);
    }
  };

  const options = (comment: PostComment) => {
    if (!post) return;
    const canMark = post.type === "question" && post.mine && !comment.best;
    const choices = [
      ...(canMark
        ? [{
            label: "Marcar como resposta certa",
            onPress: () =>
              void api
                .markBestAnswer({ id: comment.id })
                .then(() => {
                  patchPost(id, { resolved: true });
                  void load();
                })
                .catch((e) => fail("Não foi possível marcar", e)),
          }]
        : []),
      ...(comment.mine
        ? [{
            label: "Eliminar comentário",
            danger: true,
            onPress: () =>
              void api
                .deleteComment({ id: comment.id })
                .then(() => {
                  setComments((old) => old?.filter((x) => x.id !== comment.id) ?? old);
                  patchPost(id, { comments: Math.max(0, post.comments - 1) });
                })
                .catch((e) => fail("Não foi possível eliminar", e)),
          }]
        : []),
    ];
    if (choices.length === 0) return;
    showPanel({ icon: glyph("ellipsis", "more_horiz"), title: `Comentário de ${comment.author.name}`, text: comment.text.slice(0, 120), choices });
  };

  if (!post) {
    return (
      <View style={{ flex: 1, backgroundColor: c.page }}>
        <ScreenTop title="Publicação" />
        {comments === null && !error ? <Loading /> : <Text style={{ fontSize: 15, color: c.muted, textAlign: "center", padding: space.group }}>Esta publicação já não está disponível.</Text>}
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: c.page }}>
      <ScreenTop title={post.type === "question" ? "Pergunta" : "Publicação"} />
      <FlatList
        data={comments ?? []}
        keyExtractor={(x) => x.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: space.margin, paddingBottom: space.group }}
        ListHeaderComponent={
          <View>
            <PostCard post={post} detail onGone={() => router.back()} />
            <Text style={{ fontSize: 16, fontWeight: "700", color: c.text, marginVertical: space.stack }}>
              {post.type === "question" ? "Respostas" : "Comentários"} ({post.comments})
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable accessibilityRole="button" accessibilityLabel={`Comentário de ${item.author.name}`} onLongPress={() => options(item)} onPress={() => options(item)} style={{ backgroundColor: c.card, borderRadius: 18, padding: space.inset, marginBottom: space.stack, borderWidth: item.best ? 1.5 : 0, borderColor: GREEN }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.stack }}>
              <Text style={{ fontSize: 14, fontWeight: "700", color: c.text }}>{item.author.name}</Text>
              <Text style={{ fontSize: 12, color: c.muted }}>{timeAgo(Date.parse(item.createdAt))}</Text>
              {item.best ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginLeft: "auto" }}>
                  <SymbolView name={glyph("checkmark.circle.fill", "check_circle")} size={16} tintColor={GREEN} />
                  <Text style={{ fontSize: 12, fontWeight: "700", color: GREEN }}>Resposta certa</Text>
                </View>
              ) : null}
            </View>
            <Text style={{ fontSize: 15, lineHeight: 21, color: c.text, marginTop: 4 }}>{item.text}</Text>
          </Pressable>
        )}
        ListEmptyComponent={
          comments === null && !error ? <Loading compact size="small" /> : error ? (
            <Pressable accessibilityRole="button" onPress={() => void load()}><Text style={{ fontSize: 15, color: c.muted, textAlign: "center", padding: space.inset }}>{error} Toca para tentar de novo.</Text></Pressable>
          ) : <Text style={{ fontSize: 15, color: c.muted, textAlign: "center", padding: space.inset }}>{post.type === "question" ? "Ainda ninguém respondeu." : "Ainda não há comentários."}</Text>
        }
      />
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: space.item, paddingHorizontal: space.margin, paddingTop: space.stack, paddingBottom: insets.bottom + space.stack, backgroundColor: c.card }}>
        <TextInput value={text} onChangeText={setText} maxLength={2000} multiline placeholder={post.type === "question" ? "Escreve a tua resposta" : "Escreve um comentário"} placeholderTextColor={c.muted} style={{ flex: 1, maxHeight: 120, backgroundColor: c.search, borderRadius: 20, paddingHorizontal: space.inset, paddingVertical: space.item, fontSize: 15, color: c.text }} />
        <Pressable accessibilityRole="button" accessibilityLabel="Enviar" disabled={!text.trim() || sending} onPress={() => { tick(); void send(); }} style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: text.trim() ? "#4b5be0" : c.search, alignItems: "center", justifyContent: "center" }}>
          {sending ? <ActivityIndicator color="#ffffff" /> : <SymbolView name={glyph("arrow.up", "arrow_upward")} size={22} tintColor={text.trim() ? "#ffffff" : c.muted} />}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
