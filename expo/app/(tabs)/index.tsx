import { Image } from "expo-image";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Communities } from "@/components/Communities";
import { Feed } from "@/components/Feed";
import { type Glyph, glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { needsAccount } from "@/lib/social";
import { useTabInsets } from "@/lib/tabInsets";
import { space, useThemeColors } from "@/lib/theme";

const BLUE = "#4b5be0";

const icons = {
  search: glyph("magnifyingglass", "search"),
  saved: glyph("bookmark", "bookmark_border"),
  bell: glyph("bell", "notifications_none"),
  plus: glyph("plus", "add"),
};

type Tab = "foryou" | "forum";
type Forum = "questions" | "communities";

function RoundButton({ icon, label, onPress }: { icon: Glyph; label: string; onPress: () => void }) {
  const c = useSurface();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => { tick(); onPress(); }} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: c.card, alignItems: "center", justifyContent: "center" }}>
      <SymbolView name={icon} size={21} tintColor={c.text} />
    </Pressable>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const c = useSurface();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { tick(); onPress(); }} style={{ borderRadius: 18, paddingHorizontal: space.inset, minHeight: 36, alignItems: "center", justifyContent: "center", backgroundColor: on ? c.text : c.card }}>
      <Text style={{ fontSize: 14, fontWeight: "600", color: on ? c.page : c.muted }}>{label}</Text>
    </Pressable>
  );
}

/** Início: what the people of Omnia publish. "Para ti" mixes photos, articles and questions; "Fórum" is questions and communities. */
export default function HomeScreen() {
  const insets = useTabInsets();
  const colors = useThemeColors();
  const c = useSurface();
  const [tab, setTab] = useState<Tab>("foryou");
  const [forum, setForum] = useState<Forum>("questions");

  const header = (
    <View style={{ marginBottom: space.item }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Image source={require("../../assets/omnia-symbol.png")} accessibilityRole="header" accessibilityLabel="Omnia" contentFit="contain" tintColor={colors.foreground} style={{ width: 56, height: 52 }} />
        <View style={{ flexDirection: "row", gap: space.item }}>
          <RoundButton icon={icons.search} label="Pesquisar" onPress={() => router.push("/pesquisa")} />
          <RoundButton icon={icons.saved} label="Guardados" onPress={() => needsAccount("ver os teus guardados") && router.push("/guardados")} />
          <RoundButton icon={icons.bell} label="Notificações" onPress={() => router.push("/notificacoes")} />
        </View>
      </View>
      <View style={{ flexDirection: "row", marginTop: space.stack, borderBottomWidth: 1, borderBottomColor: c.search }}>
        {([["foryou", "Para ti"], ["forum", "Fórum"]] as const).map(([id, label]) => (
          <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: tab === id }} onPress={() => { tick(); setTab(id); }} style={{ flex: 1, minHeight: 46, alignItems: "center", justifyContent: "center", borderBottomWidth: 2, borderBottomColor: tab === id ? BLUE : "transparent" }}>
            <Text style={{ fontSize: 15, fontWeight: tab === id ? "700" : "500", color: tab === id ? c.text : c.muted }}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {tab === "forum" ? (
        <View style={{ flexDirection: "row", gap: space.stack, marginTop: space.item }}>
          <Chip label="Perguntas" on={forum === "questions"} onPress={() => setForum("questions")} />
          <Chip label="Comunidades" on={forum === "communities"} onPress={() => setForum("communities")} />
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.page }}>
      {tab === "foryou" ? (
        <Feed key="foryou" filter={{}} header={header} empty="Ainda ninguém publicou. Sê a primeira pessoa: toca no + para publicar uma foto, uma pergunta ou um artigo." />
      ) : forum === "questions" ? (
        <Feed key="questions" filter={{ questionsOnly: true }} header={header} empty="Ainda não há perguntas. Toca no + para fazer a primeira." />
      ) : (
        <Communities header={header} />
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Criar"
        onPress={() => {
          tick();
          if (needsAccount("publicar")) router.push("/nova-publicacao");
        }}
        style={{ position: "absolute", right: space.margin, bottom: insets.bottom + 12, width: 56, height: 56, borderRadius: 28, backgroundColor: BLUE, alignItems: "center", justifyContent: "center", elevation: 6, shadowColor: BLUE, shadowOpacity: 0.4, shadowRadius: 12, shadowOffset: { width: 0, height: 6 } }}
      >
        <SymbolView name={icons.plus} size={28} tintColor="#ffffff" />
      </Pressable>
    </View>
  );
}
