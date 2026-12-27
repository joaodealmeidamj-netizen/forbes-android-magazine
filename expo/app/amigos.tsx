import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { TextInput, View } from "react-native";

import { CloudPage } from "@/components/CloudPage";
import { glyph, useSurface } from "@/lib/folders";
import { space } from "@/lib/theme";

// Interface only: there is no server to search yet, so no friend is ever listed or invented.
export default function FriendsScreen() {
  const c = useSurface();
  const [query, setQuery] = useState("");
  const typed = query.trim().length > 0;

  return (
    <CloudPage
      title="Amigos"
      text="Procura as pessoas que já estão no Starbook Cloud."
      icon={glyph("person.crop.circle.badge.plus", "person_search")}
      emptyTitle={typed ? "Pesquisa ainda indisponível" : "Ainda sem amigos"}
      emptyText={
        typed
          ? "A pesquisa de amigos funciona quando o Starbook Cloud estiver ligada."
          : "Escreve o nome ou o ID de um amigo para o procurares na nuvem."
      }
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.item, backgroundColor: c.search, borderRadius: 18, paddingHorizontal: space.inset, marginTop: space.margin }}>
        <SymbolView name={glyph("magnifyingglass", "search")} size={22} tintColor={c.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Procurar amigo"
          placeholderTextColor={c.muted}
          accessibilityLabel="Procurar amigo"
          autoCapitalize="none"
          autoCorrect={false}
          style={{ flex: 1, minHeight: 52, fontSize: 16, color: c.text }}
        />
      </View>
    </CloudPage>
  );
}
