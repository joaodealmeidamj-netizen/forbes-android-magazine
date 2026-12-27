import { useFocusEffect, router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { type ReactElement, useCallback, useEffect, useRef, useState } from "react";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";

import { Loading } from "@/components/Loading";
import { PostCard } from "@/components/PostCard";
import { PostSkeletons } from "@/components/PostSkeleton";
import { useAccount } from "@/lib/account";
import * as api from "@/lib/api.gen";
import { glyph, useSurface } from "@/lib/folders";
import { errorText, onBlocked, type Post, rememberPosts } from "@/lib/social";
import { useTabInsets } from "@/lib/tabInsets";
import { space } from "@/lib/theme";

export type FeedFilter = { questionsOnly?: boolean; communityId?: string; savedOnly?: boolean; mineOnly?: boolean; /** Best first, by stars, instead of newest first: how a community lifts good posts. */ ranked?: boolean };

/** A list of posts from the server, newest first, that loads more as you reach the end and refreshes when pulled. */
export function Feed({ filter, header, empty, tabBar = true }: { filter: FeedFilter; header?: ReactElement; empty: string; tabBar?: boolean }) {
  const c = useSurface();
  const insets = useTabInsets();
  const { signedIn, loaded } = useAccount();
  const [list, setList] = useState<Post[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [more, setMore] = useState(false);
  const busy = useRef(false);
  const key = JSON.stringify(filter);
  const loadedKey = useRef("");

  const load = useCallback(
    async (reset: boolean) => {
      if (busy.current) return;
      busy.current = true;
      try {
        const more = reset || !next ? {} : filter.ranked ? { offset: Number(next) } : { before: next };
        const page = await api.listPosts({ ...filter, ...more });
        rememberPosts(page.posts);
        setList((old) => (reset || !old ? page.posts : [...old, ...page.posts.filter((p) => !old.some((o) => o.id === p.id))]));
        setNext(page.next);
        setError(null);
      } catch (e) {
        setError(errorText(e));
      } finally {
        busy.current = false;
        setRefreshing(false);
        setMore(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, next],
  );

  // Someone was blocked: the list is read again, now without that person.
  useEffect(() => onBlocked(() => void load(true)), [load]);

  // Back on this page (after publishing or commenting) the list is read again, quietly.
  useFocusEffect(
    useCallback(() => {
      if (!signedIn) return;
      if (loadedKey.current !== key) {
        loadedKey.current = key;
        setList(null);
      }
      void load(true);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [signedIn, key]),
  );

  const padding = { paddingTop: tabBar ? insets.top + space.stack : space.stack, paddingBottom: tabBar ? insets.bottom + 90 : space.group, paddingHorizontal: space.margin };

  if (!loaded) return <View style={{ ...padding, flex: 1 }}>{header}<PostSkeletons /></View>;
  if (!signedIn) {
    return (
      <View style={{ ...padding, flex: 1 }}>
        {header}
        <View style={{ alignItems: "center", paddingVertical: space.pause, gap: space.item }}>
          <SymbolView name={glyph("person.crop.circle.badge.plus", "person_add")} size={56} tintColor={c.muted} />
          <Text style={{ fontSize: 19, fontWeight: "700", color: c.text, textAlign: "center" }}>Entra para veres o Starbook</Text>
          <Text style={{ fontSize: 15, color: c.muted, textAlign: "center" }}>Com uma conta grátis vês o que as pessoas publicam, dás estrelas, comentas e publicas também.</Text>
          <Pressable accessibilityRole="button" onPress={() => router.push("/criar-conta")} style={{ backgroundColor: "#4b5be0", borderRadius: 18, minHeight: 50, paddingHorizontal: space.group, alignItems: "center", justifyContent: "center", marginTop: space.stack }}>
            <Text style={{ fontSize: 16, fontWeight: "700", color: "#ffffff" }}>Criar conta</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => router.push("/entrar")} hitSlop={10}>
            <Text style={{ fontSize: 15, fontWeight: "600", color: "#4b5be0" }}>Já tenho conta. Entrar</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <FlatList
      data={list ?? []}
      keyExtractor={(post) => post.id}
      renderItem={({ item }) => <PostCard post={item} onGone={() => setList((old) => old?.filter((p) => p.id !== item.id) ?? old)} />}
      contentContainerStyle={{ ...padding, paddingHorizontal: 0 }}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={header ? <View style={{ paddingHorizontal: space.margin }}>{header}</View> : undefined}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(true); }} tintColor={c.text} />}
      onEndReachedThreshold={0.5}
      onEndReached={() => {
        if (next && !more && !busy.current) {
          setMore(true);
          void load(false);
        }
      }}
      ListFooterComponent={more ? <Loading compact size="small" /> : undefined}
      ListEmptyComponent={
        list === null && !error ? (
          <View style={{ paddingHorizontal: space.margin }}><PostSkeletons /></View>
        ) : error ? (
          <View style={{ paddingHorizontal: space.margin, alignItems: "center", paddingVertical: space.pause, gap: space.item }}>
            <Text style={{ fontSize: 15, color: c.muted, textAlign: "center" }}>{error}</Text>
            <Pressable accessibilityRole="button" onPress={() => void load(true)} hitSlop={10}>
              <Text style={{ fontSize: 15, fontWeight: "700", color: "#4b5be0" }}>Tentar de novo</Text>
            </Pressable>
          </View>
        ) : (
          <Text style={{ fontSize: 15, color: c.muted, textAlign: "center", paddingVertical: space.pause, paddingHorizontal: space.margin }}>{empty}</Text>
        )
      }
    />
  );
}
