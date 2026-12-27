import { Image } from "expo-image";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useRef, useState } from "react";
import { Pressable, Share, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";

import { Avatar } from "@/components/Avatar";
import { glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { type Post, postMenu, toggleSave, toggleStar, usePost } from "@/lib/social";
import { space } from "@/lib/theme";

const STAR = "#f0a020";
const BLUE = "#4b5be0";
const GREEN = "#1a9e6e";

const icons = {
  star: glyph("star", "star_border"),
  starOn: glyph("star.fill", "star"),
  comment: glyph("bubble.left", "chat_bubble_outline"),
  save: glyph("bookmark", "bookmark_border"),
  saveOn: glyph("bookmark.fill", "bookmark"),
  share: glyph("square.and.arrow.up", "ios_share"),
  more: glyph("ellipsis", "more_horiz"),
  question: glyph("questionmark.circle.fill", "help"),
  done: glyph("checkmark.circle.fill", "check_circle"),
};

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
/** The short time of a post, as on a timeline: "agora", "5 min", "3 h", "2 d", then the date. */
export function shortTime(time: number, now = Date.now()): string {
  const minutes = Math.floor((now - time) / 60_000);
  if (minutes < 1) return "agora";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} d`;
  const d = new Date(time);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${d.getFullYear() === new Date(now).getFullYear() ? "" : ` ${d.getFullYear()}`}`;
}

/** 1 200 becomes 1,2 mil; 3 400 000 becomes 3,4 M. Small numbers stay as they are, and zero is not shown. */
function compact(n: number): string {
  if (n <= 0) return "";
  if (n < 1000) return String(n);
  if (n < 1_000_000) return `${(n / 1000).toFixed(n < 10_000 ? 1 : 0).replace(".", ",").replace(",0", "")} mil`;
  return `${(n / 1_000_000).toFixed(1).replace(".", ",").replace(",0", "")} M`;
}

/** One action under a post: an icon and its count, with a big enough area to touch. */
function Action({ icon, size = 20, color, count, label, onPress, pop = false, active = false }: { icon: Parameters<typeof SymbolView>[0]["name"]; size?: number; color: string; count?: string; label: string; onPress: () => void; pop?: boolean; active?: boolean }) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const first = useRef(true);
  // The star and the bookmark give a small bounce when they are turned on.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (pop && active && !reduced) scale.value = withSequence(withTiming(0.7, { duration: 80 }), withSpring(1, { damping: 7, stiffness: 260 }));
  }, [active, pop, reduced, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={pop ? { selected: active } : undefined} onPress={onPress} hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }} style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 36, minWidth: 44 }}>
      <Animated.View style={style}>
        <SymbolView name={icon} size={size} tintColor={color} />
      </Animated.View>
      {count ? <Text style={{ fontSize: 13, color, fontVariant: ["tabular-nums"] }}>{count}</Text> : null}
    </Pressable>
  );
}

/** A post of the feed, laid out like a timeline: photo of the author on the left, everything else beside it. */
export function PostCard({ post: loaded, detail = false, onGone }: { post: Post; detail?: boolean; onGone?: () => void }) {
  const c = useSurface();
  const post = usePost(loaded.id) ?? loaded;
  const [ratio, setRatio] = useState(4 / 3);
  const question = post.type === "question";
  // A text post is sent with its first line as the title (the server asks for one); that line is already the start of the text, so it is not shown twice.
  const title = post.title && post.text.startsWith(post.title.replace(/…$/, "")) ? null : post.title;

  const open = () => {
    if (detail) return;
    tick();
    router.push({ pathname: "/publicacao/[id]", params: { id: post.id } });
  };
  const share = () => {
    tick();
    const words = (post.title ?? post.text).trim();
    void Share.share({ message: `${words.length > 140 ? `${words.slice(0, 137)}…` : words}\n\n${post.author.name} no Starbook` }).catch(() => {});
  };

  return (
    <View style={{ flexDirection: "row", gap: space.item, paddingHorizontal: space.margin, paddingTop: space.item, paddingBottom: space.stack, borderBottomWidth: 1, borderBottomColor: c.search }}>
      {/* Only shown, never opened: the Starbook has no profile pages, so a name or photo cannot be tapped. */}
      <Avatar name={post.author.name} url={post.author.avatarUrl} anonymous={post.anonymous} size={44} />

      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text numberOfLines={1} selectable={false} style={{ flexShrink: 1, fontSize: 15, fontWeight: "700", color: c.text }}>{post.author.name}</Text>
          <Text style={{ fontSize: 14, color: c.muted }}>·</Text>
          <Text numberOfLines={1} style={{ fontSize: 14, color: c.muted }}>{shortTime(Date.parse(post.createdAt))}</Text>
          <View style={{ flex: 1 }} />
          <Pressable accessibilityRole="button" accessibilityLabel="Mais opções" hitSlop={12} onPress={() => postMenu(post, onGone)}>
            <SymbolView name={icons.more} size={20} tintColor={c.muted} />
          </Pressable>
        </View>

        {post.community || question ? (
          <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: space.stack, marginTop: 3 }}>
            {question ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <SymbolView name={post.resolved ? icons.done : icons.question} size={14} tintColor={post.resolved ? GREEN : STAR} />
                <Text style={{ fontSize: 13, fontWeight: "600", color: post.resolved ? GREEN : STAR }}>{post.resolved ? "Pergunta resolvida" : "Pergunta"}</Text>
              </View>
            ) : null}
            {post.community ? <Text numberOfLines={1} style={{ fontSize: 13, color: c.muted }}>em /{post.community.name}</Text> : null}
          </View>
        ) : null}

        <Pressable accessibilityRole={detail ? undefined : "button"} accessibilityLabel={title ?? "Abrir publicação"} onPress={open} disabled={detail}>
          {title ? <Text style={{ fontSize: detail ? 20 : 17, lineHeight: detail ? 27 : 23, fontWeight: "700", color: c.text, marginTop: space.stack }}>{title}</Text> : null}
          {post.text ? (
            <Text numberOfLines={detail ? undefined : 8} style={{ fontSize: detail ? 17 : 15, lineHeight: detail ? 25 : 22, color: c.text, marginTop: title ? 4 : space.stack }}>
              {post.text}
            </Text>
          ) : null}
          {post.imageUrl ? (
            <Image
              source={{ uri: post.imageUrl }}
              contentFit="cover"
              transition={150}
              accessibilityLabel="Imagem da publicação"
              onLoad={(e) => {
                const { width, height } = e.source;
                if (width && height) setRatio(Math.min(1.91, Math.max(0.8, width / height)));
              }}
              style={{ width: "100%", aspectRatio: ratio, borderRadius: 16, marginTop: space.item, backgroundColor: c.search, borderWidth: 1, borderColor: c.search }}
            />
          ) : null}
        </Pressable>

        {detail ? (
          <Text style={{ fontSize: 14, color: c.muted, marginTop: space.item }}>
            {new Date(post.createdAt).toLocaleString("pt-PT", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short", year: "numeric" })}
          </Text>
        ) : null}

        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: space.stack, marginRight: -space.stack }}>
          <Action icon={icons.comment} size={19} color={c.muted} count={compact(post.comments)} label={`${post.comments} comentários. Abrir`} onPress={open} />
          <Action pop active={post.starred} icon={post.starred ? icons.starOn : icons.star} size={21} color={post.starred ? STAR : c.muted} count={compact(post.stars)} label={post.starred ? "Tirar a estrela" : "Dar estrela"} onPress={() => { tick(); void toggleStar(post); }} />
          <Action pop active={post.saved} icon={post.saved ? icons.saveOn : icons.save} size={20} color={post.saved ? BLUE : c.muted} label={post.saved ? "Tirar dos guardados" : "Guardar"} onPress={() => { tick(); void toggleSave(post); }} />
          <Action icon={icons.share} size={19} color={c.muted} label="Partilhar" onPress={share} />
        </View>
      </View>
    </View>
  );
}
