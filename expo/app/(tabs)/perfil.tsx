import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Pressable, ScrollView, Text, View } from "react-native";

import { type Glyph, glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { type InfoId, showInfo } from "@/lib/panel";
import { useTabInsets } from "@/lib/tabInsets";
import { space } from "@/lib/theme";

const PURPLE = "#7a78dc";
const RED = "#d64545";

type Row = { title: string; subtitle?: string; icon: Glyph; href?: "/privacidade" | "/politica" | "/nuvem" | "/ficheiros"; info?: InfoId };

const services: Row[] = [
  { title: "Omnia Cloud", subtitle: "Sincronização e cópias de segurança", icon: glyph("cloud", "cloud"), href: "/nuvem" },
  { title: "Armazenamento", subtitle: "Gerir espaço e ficheiros", icon: glyph("externaldrive", "hard_drive"), href: "/ficheiros" },
];

const settings: Row[] = [
  { title: "Notificações", icon: glyph("bell", "notifications"), info: "notificacoes" },
  { title: "Privacidade e segurança", icon: glyph("checkmark.shield", "verified_user"), href: "/privacidade" },
  { title: "Idioma e região", icon: glyph("globe", "language"), info: "idioma" },
  { title: "Ajuda e suporte", icon: glyph("questionmark.circle", "help"), info: "ajuda" },
  { title: "Sobre a Omnia", icon: glyph("info.circle", "info"), href: "/politica" },
];

export default function PerfilScreen() {
  const insets = useTabInsets();
  const c = useSurface();
  const explain = (id: InfoId) => () => {
    tick();
    showInfo(id);
  };
  const card = { backgroundColor: c.card, borderRadius: 22, marginTop: space.inset } as const;

  const group = (rows: Row[], color: string) => (
    <View style={{ ...card, paddingVertical: space.stack }}>
      {rows.map((row) => (
        <Pressable
          key={row.title}
          accessibilityRole="button"
          accessibilityLabel={row.title}
          onPress={() => {
            if (!row.href) return row.info && explain(row.info)();
            tick();
            router.push(row.href);
          }}
          style={{ flexDirection: "row", alignItems: "center", gap: space.inset, minHeight: row.subtitle ? 62 : 52, paddingHorizontal: space.inset }}
        >
          <SymbolView name={row.icon} size={24} tintColor={color} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, fontWeight: "500", color: c.text }}>{row.title}</Text>
            {row.subtitle ? <Text style={{ fontSize: 13, color: c.muted, marginTop: 2 }}>{row.subtitle}</Text> : null}
          </View>
          <SymbolView name={glyph("chevron.right", "chevron_right")} size={20} tintColor={c.muted} />
        </Pressable>
      ))}
    </View>
  );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.page }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingTop: insets.top + space.stack, paddingBottom: insets.bottom + space.group, paddingHorizontal: space.margin }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text accessibilityRole="header" style={{ fontSize: 24, fontWeight: "700", color: c.text }}>Perfil</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Definições" onPress={explain("definicoes")} hitSlop={12}>
          <SymbolView name={glyph("gearshape", "settings")} size={26} tintColor={c.text} />
        </Pressable>
      </View>

      <View style={{ alignItems: "center", marginTop: space.group }}>
        <View style={{ width: 104, height: 104, borderRadius: 52, backgroundColor: c.search, alignItems: "center", justifyContent: "center" }}>
          <SymbolView name={glyph("person", "person")} size={50} tintColor={c.muted} />
        </View>
        <Text style={{ fontSize: 24, fontWeight: "700", color: c.text, marginTop: space.inset }}>Utilizador Omnia</Text>
        <Text style={{ fontSize: 14, color: c.muted, marginTop: space.stack }}>Omnia ID · Não associado</Text>
        <Pressable accessibilityRole="button" onPress={explain("editarPerfil")} hitSlop={8} style={{ paddingVertical: space.inset }}>
          <Text style={{ fontSize: 14, color: c.muted }}>Editar perfil</Text>
        </Pressable>
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={() => {
          tick();
          router.push("/criar-conta");
        }}
        style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.stack, minHeight: 56, borderRadius: 28, backgroundColor: c.text }}
      >
        <SymbolView name={glyph("person.badge.plus", "person_add")} size={22} tintColor={c.page} />
        <Text style={{ fontSize: 16, fontWeight: "700", color: c.page }}>Criar conta Omnia</Text>
      </Pressable>

      <View style={{ ...card, padding: space.inset }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text style={{ fontSize: 17, fontWeight: "700", color: c.text }}>O meu armazenamento</Text>
          <Pressable accessibilityRole="button" onPress={() => router.navigate("/ficheiros")} hitSlop={12}>
            <Text style={{ fontSize: 14, color: c.muted }}>Ver detalhes</Text>
          </Pressable>
        </View>
        <Text style={{ fontSize: 14, color: c.muted, marginTop: space.inset }}>0 B utilizados</Text>
        <View style={{ height: 8, borderRadius: 4, backgroundColor: c.search, marginTop: space.inset }} />
      </View>

      {group(services, PURPLE)}
      {group(settings, c.muted)}

      <Pressable accessibilityRole="button" onPress={explain("terminarSessao")} style={{ alignItems: "center", paddingTop: space.group, paddingBottom: space.stack }}>
        <Text style={{ fontSize: 16, fontWeight: "600", color: RED }}>Terminar sessão</Text>
      </Pressable>
      <Text style={{ fontSize: 12, color: c.muted, textAlign: "center" }}>Omnia · A tua vida digital, num só lugar.</Text>
    </ScrollView>
  );
}
