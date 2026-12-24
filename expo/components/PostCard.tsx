import { Image } from "expo-image";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Pressable, Text, View } from "react-native";

import { Avatar } from "@/components/Avatar";
import { timeAgo } from "@/lib/alerts";
import { glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { blockPostAuthor, type Post, postMenu, report, toggleSave, toggleStar, usePost } from "@/lib/social";
import { space } from "@/lib/theme";

const STAR = "#f0a020";
const BLUE = "#4b5be0";

const icons = {
  star: glyph("star", "star_border"),
  starOn: glyph("star.fill", "star"),
  comment: glyph("bubble.left", "chat_bubble_outline"),
  save: glyph("bookmark", "bookmark_border"),
  saveOn: glyph("bookmark.fill", "bookmark"),
  more: glyph("ellipsis", "more_horiz"),
  flag: glyph("flag", "flag"),
  block: glyph("hand.raised", "block"),
};

const LABEL = { photo: "Foto", article: "Artigo", question: "Pergunta" } as const;
/** A post of the feed. `post` is what the list loaded; stars and saves are read live from the shared store. */
export function PostCard({ post: loaded, detail = false, onGone }: { post: Post; detail?: boolean; onGone?: () => void }) {
  const c = useSurface();
  const post = usePost(loaded.id) ?? loaded;
  const label = post.type === "question" && post.resolved ? "Resolvida" : (LABEL[post.type as keyof typeof LABEL] ?? "Publicação");
  const tag = post.type === "question" ? (post.resolved ? { bg: "#16402f", fg: "#6be0a8" } : { bg: "#4a3417", fg: "#ffc36b" }) : { bg: "#2b2f55", fg: "#aab3ff" };

  const open = () => {
    if (detail) return;
    tick();
    router.push({ pathname: "/publicacao/[id]", params: { id: post.id } });
  };

  return (
    <View style={{ backgroundColor: c.card, borderRadius: 22, padding: space.inset, marginBottom: space.item }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.item }}>
        <Avatar name={post.author.name} url={post.author.avatarUrl} anonymous={post.anonymous} />
        <View style={{ flex: 1 }}>
          {/* Only shown, never opened: the Omnia has no profile pages, so a name cannot be tapped. */}
          <Text numberOfLines={1} selectable={false} style={{ fontSize: 15, fontWeight: "600", color: c.text }}>{post.author.name}</Text>
          <Text numberOfLines={1} style={{ fontSize: 12, color: c.muted, marginTop: 1 }}>
            {timeAgo(Date.parse(post.createdAt))}
            {post.community ? ` · /${post.community.name}` : ""}
          </Text>
        </View>
        <View style={{ backgroundColor: tag.bg, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 4 }}>
          <Text style={{ fontSize: 11, fontWeight: "700", color: tag.fg }}>{label}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Mais opções" hitSlop={10} onPress={() => postMenu(post, onGone)}>
          <SymbolView name={icons.more} size={22} tintColor={c.muted} />
        </Pressable>
      </View>

      <Pressable accessibilityRole={detail ? undefined : "button"} accessibilityLabel={post.title ?? "Abrir publicação"} onPress={open} disabled={detail}>
        {post.title ? <Text style={{ fontSize: 18, fontWeight: "700", color: c.text, marginTop: space.item }}>{post.title}</Text> : null}
        {post.imageUrl ? (
          <Image source={{ uri: post.imageUrl }} contentFit="cover" accessibilityLabel="Imagem da publicação" style={{ width: "100%", aspectRatio: 4 / 3, borderRadius: 16, marginTop: space.item, backgroundColor: c.search }} />
        ) : null}
        {post.text ? (
          <Text numberOfLines={detail ? undefined : 6} style={{ fontSize: 15, lineHeight: 22, color: c.text, marginTop: space.item }}>
            {post.text}
          </Text>
        ) : null}
      </Pressable>

      <View style={{ flexDirection: "row", alignItems: "center", gap: space.margin, marginTop: space.item }}>
        <Pressable accessibilityRole="button" accessibilityLabel={post.starred ? "Tirar a estrela" : "Dar estrela"} onPress={() => { tick(); void toggleStar(post); }} hitSlop={8} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <SymbolView name={post.starred ? icons.starOn : icons.star} size={22} tintColor={post.starred ? STAR : c.muted} />
          <Text style={{ fontSize: 14, fontWeight: "600", color: post.starred ? STAR : c.muted }}>{post.stars}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Comentários" onPress={open} hitSlop={8} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <SymbolView name={icons.comment} size={21} tintColor={c.muted} />
          <Text style={{ fontSize: 14, fontWeight: "600", color: c.muted }}>{post.comments}</Text>
        </Pressable>
        <View style={{ flex: 1 }} />
        <Pressable accessibilityRole="button" accessibilityLabel={post.saved ? "Tirar dos guardados" : "Guardar"} onPress={() => { tick(); void toggleSave(post); }} hitSlop={8}>
          <SymbolView name={post.saved ? icons.saveOn : icons.save} size={22} tintColor={post.saved ? BLUE : c.muted} />
        </Pressable>
      </View>

      {/* Safety in plain sight: on every post that is not the reader's own. */}
      {post.mine ? null : (
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.margin, marginTop: space.item, paddingTop: space.item, borderTopWidth: 1, borderTopColor: c.search }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Denunciar esta publicação" onPress={() => { tick(); report(post); }} hitSlop={8} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <SymbolView name={icons.flag} size={16} tintColor={c.muted} />
            <Text style={{ fontSize: 13, fontWeight: "600", color: c.muted }}>Denunciar</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Bloquear esta pessoa" onPress={() => { tick(); blockPostAuthor(post, onGone); }} hitSlop={8} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <SymbolView name={icons.block} size={16} tintColor={c.muted} />
            <Text style={{ fontSize: 13, fontWeight: "600", color: c.muted }}>Bloquear esta pessoa</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}
