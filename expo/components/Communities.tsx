import { router, useFocusEffect } from "expo-router";
import { SymbolView } from "expo-symbols";
import { type ReactElement, useCallback, useState } from "react";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";

import { Loading } from "@/components/Loading";
import { useAccount } from "@/lib/account";
import * as api from "@/lib/api.gen";
import { glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { showPanel } from "@/lib/panel";
import { type Community, errorText, fail, needsAccount } from "@/lib/social";
import { useTabInsets } from "@/lib/tabInsets";
import { space } from "@/lib/theme";

const COLORS = ["#4b5be0", "#e5484d", "#1a9e6e", "#f0a020", "#8275e0", "#2f86de", "#d9622b"];
export const communityColor = (name: string) => COLORS[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % COLORS.length] as string;

export function newCommunity(onCreated: (c: Community) => void) {
  if (!needsAccount("criar uma comunidade")) return;
  showPanel({
    icon: glyph("person.3", "groups"),
    title: "Nova comunidade",
    text: "Escolhe um nome curto, com 3 a 30 letras minúsculas, números ou hífen. Exemplo: fotografia-angola.",
    input: {
      placeholder: "nome-da-comunidade",
      label: "Seguinte",
      onSubmit: (name) =>
        showPanel({
          icon: glyph("person.3", "groups"),
          title: `/${name.trim().toLowerCase()}`,
          text: "Escreve numa frase sobre o que é esta comunidade.",
          input: {
            placeholder: "Descrição (opcional)",
            label: "Criar comunidade",
            onSubmit: (description) =>
              void api
                .createCommunity({ name: name.trim().toLowerCase(), description })
                .then(onCreated)
                .catch((e) => fail("Não foi possível criar a comunidade", e)),
          },
        }),
    },
  });
}

/** Every community, with a button to join or leave. */
export function Communities({ header }: { header?: ReactElement }) {
  const c = useSurface();
  const insets = useTabInsets();
  const { signedIn, loaded } = useAccount();
  const [list, setList] = useState<Community[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setList((await api.listCommunities()).communities);
      setError(null);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setRefreshing(false);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      if (signedIn) void load();
    }, [signedIn, load]),
  );

  const join = async (community: Community) => {
    tick();
    const joined = !community.joined;
    setList((old) => old?.map((x) => (x.id === community.id ? { ...x, joined, members: Math.max(0, x.members + (joined ? 1 : -1)) } : x)) ?? old);
    try {
      const result = await api.setCommunityMembership({ id: community.id, joined });
      setList((old) => old?.map((x) => (x.id === community.id ? { ...x, joined: result.joined, members: result.members } : x)) ?? old);
    } catch (e) {
      setList((old) => old?.map((x) => (x.id === community.id ? community : x)) ?? old);
      fail("Não foi possível mudar", e);
    }
  };

  const padding = { paddingTop: insets.top + space.stack, paddingBottom: insets.bottom + 90, paddingHorizontal: space.margin };
  if (!loaded) return <Loading />;
  if (!signedIn) return <View style={padding}>{header}<Text style={{ fontSize: 15, color: c.muted, textAlign: "center", paddingVertical: space.pause }}>Entra na tua conta para veres as comunidades.</Text></View>;

  return (
    <FlatList
      data={list ?? []}
      keyExtractor={(x) => x.id}
      contentContainerStyle={padding}
      ListHeaderComponent={
        <>
          {header}
          <Pressable accessibilityRole="button" onPress={() => newCommunity(() => void load())} style={{ flexDirection: "row", alignItems: "center", gap: space.item, backgroundColor: c.card, borderRadius: 20, padding: space.inset, marginBottom: space.item }}>
            <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: c.search, alignItems: "center", justifyContent: "center" }}>
              <SymbolView name={glyph("plus", "add")} size={24} tintColor={c.text} />
            </View>
            <Text style={{ fontSize: 16, fontWeight: "600", color: c.text }}>Criar uma comunidade</Text>
          </Pressable>
        </>
      }
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor={c.text} />}
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Comunidade ${item.name}`}
          onPress={() => {
            tick();
            router.push({ pathname: "/comunidade/[id]", params: { id: item.id, name: item.name, description: item.description } });
          }}
          style={{ flexDirection: "row", alignItems: "center", gap: space.item, backgroundColor: c.card, borderRadius: 20, padding: space.inset, marginBottom: space.item }}
        >
          <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: communityColor(item.name), alignItems: "center", justifyContent: "center" }}>
            <Text style={{ color: "#ffffff", fontSize: 20, fontWeight: "800" }}>{item.name.charAt(0).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: "700", color: c.text }}>/{item.name}</Text>
            <Text numberOfLines={1} style={{ fontSize: 13, color: c.muted, marginTop: 2 }}>
              {item.description || `${item.members} ${item.members === 1 ? "membro" : "membros"}`}
            </Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={item.joined ? "Sair da comunidade" : "Entrar na comunidade"} onPress={() => void join(item)} hitSlop={8} style={{ borderRadius: 16, paddingHorizontal: space.inset, minHeight: 36, alignItems: "center", justifyContent: "center", backgroundColor: item.joined ? c.search : "#4b5be0" }}>
            <Text style={{ fontSize: 13, fontWeight: "700", color: item.joined ? c.text : "#ffffff" }}>{item.joined ? "Membro" : "Entrar"}</Text>
          </Pressable>
        </Pressable>
      )}
      ListEmptyComponent={
        list === null && !error ? <Loading label="A carregar…" /> : error ? (
          <View style={{ alignItems: "center", paddingVertical: space.pause, gap: space.item }}>
            <Text style={{ fontSize: 15, color: c.muted, textAlign: "center" }}>{error}</Text>
            <Pressable accessibilityRole="button" onPress={() => void load()} hitSlop={10}><Text style={{ fontSize: 15, fontWeight: "700", color: "#4b5be0" }}>Tentar de novo</Text></Pressable>
          </View>
        ) : <Text style={{ fontSize: 15, color: c.muted, textAlign: "center", paddingVertical: space.pause }}>Ainda não há comunidades. Cria a primeira.</Text>
      }
    />
  );
}
