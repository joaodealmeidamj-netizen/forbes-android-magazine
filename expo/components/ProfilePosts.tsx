import { Image } from "expo-image";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { useAccount } from "@/lib/account";
import * as api from "@/lib/api.gen";
import { glyph, useSurface } from "@/lib/folders";
import { errorText, type Post, rememberPosts } from "@/lib/social";
import { space } from "@/lib/theme";

const GAP = 3;
const COLUMNS = 3;

/** Every post of the person (or every one they saved), read page by page until the end, for the counters and the grid. */
export function useMyPosts(kind: "mine" | "saved") {
  const { signedIn } = useAccount();
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!signedIn) return setPosts([]);
    try {
      const all: Post[] = [];
      let before: string | undefined;
      // Up to 5 pages of posts; enough for a profile, and it keeps the page quick.
      for (let page = 0; page < 5; page++) {
        const res = await api.listPosts({ ...(kind === "mine" ? { mineOnly: true } : { savedOnly: true }), ...(before ? { before } : {}) });
        rememberPosts(res.posts);
        all.push(...res.posts);
        if (!res.next) break;
        before = res.next;
      }
      setPosts(all);
      setError(null);
    } catch (e) {
      setError(errorText(e));
      setPosts((old) => old ?? []);
    }
  }, [signedIn, kind]);

  useEffect(() => {
    void load();
  }, [load]);

  return { posts, error, reload: load };
}

/** A three-column grid: the photo when there is one, otherwise the first words on a card. */
export function PostGrid({ posts, width, empty }: { posts: Post[] | null; width: number; empty: string }) {
  const c = useSurface();
  const size = Math.floor((width - GAP * (COLUMNS - 1)) / COLUMNS);

  if (posts === null) {
    return (
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: GAP }}>
        {Array.from({ length: 9 }, (_, i) => (
          <View key={i} style={{ width: size, height: size, backgroundColor: c.search, opacity: 0.6 }} />
        ))}
      </View>
    );
  }
  if (posts.length === 0) {
    return <Text style={{ fontSize: 15, color: c.muted, textAlign: "center", paddingVertical: space.group }}>{empty}</Text>;
  }
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: GAP }}>
      {posts.map((p) => (
        <Pressable
          key={p.id}
          accessibilityRole="button"
          accessibilityLabel={p.title ?? p.text.slice(0, 60)}
          onPress={() => router.push({ pathname: "/publicacao/[id]", params: { id: p.id } })}
          style={{ width: size, height: size, backgroundColor: c.card, overflow: "hidden" }}
        >
          {p.imageUrl ? (
            <Image source={{ uri: p.imageUrl }} style={{ width: size, height: size }} contentFit="cover" />
          ) : (
            <View style={{ flex: 1, padding: space.stack, justifyContent: "center" }}>
              <Text numberOfLines={5} style={{ fontSize: 12, color: c.text }}>{p.title ?? p.text}</Text>
            </View>
          )}
          {p.type === "question" ? (
            <View style={{ position: "absolute", top: 4, right: 4, backgroundColor: "rgba(0,0,0,0.55)", borderRadius: 10, padding: 3 }}>
              <SymbolView name={glyph("questionmark.circle.fill", "help")} size={14} tintColor="#ffffff" />
            </View>
          ) : null}
        </Pressable>
      ))}
    </View>
  );
}
