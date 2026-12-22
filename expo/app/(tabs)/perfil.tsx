import { Image } from "expo-image";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Pressable, ScrollView, Text, View } from "react-native";

import { Loading } from "@/components/Loading";
import { signOut, useAccount } from "@/lib/account";
import { pickAvatar, removeAvatar, useAvatar } from "@/lib/avatar";
import { useUnreadCount } from "@/lib/alerts";
import { useCloud } from "@/lib/cloud";
import { useDevice } from "@/lib/device";
import { type Glyph, glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { type InfoId, showInfo, showPanel } from "@/lib/panel";
import { bytesText, storageAvailable, useStorageUsage } from "@/lib/storage";
import { useTabInsets } from "@/lib/tabInsets";
import { space } from "@/lib/theme";

const PURPLE = "#7a78dc";
const RED = "#d64545";

type Row = { title: string; subtitle?: string; icon: Glyph; href?: "/privacidade" | "/politica" | "/nuvem" | "/ficheiros" | "/notificacoes"; info?: InfoId };

const services: Row[] = [
  { title: "Omnia Cloud", subtitle: "Sincronização e cópias de segurança", icon: glyph("cloud", "cloud"), href: "/nuvem" },
  { title: "Armazenamento", subtitle: "Gerir espaço e ficheiros", icon: glyph("externaldrive", "hard_drive"), href: "/ficheiros" },
];

const settings: Row[] = [
  { title: "Notificações", icon: glyph("bell", "notifications"), href: "/notificacoes" },
  { title: "Privacidade e segurança", icon: glyph("checkmark.shield", "verified_user"), href: "/privacidade" },
  { title: "Idioma e região", icon: glyph("globe", "language"), info: "idioma" },
  { title: "Ajuda e suporte", icon: glyph("questionmark.circle", "help"), info: "ajuda" },
  { title: "Sobre a Omnia", icon: glyph("info.circle", "info"), href: "/politica" },
];

/** The real state of the phone's storage: used, free, and what it means. */
function StorageCard() {
  const c = useSurface();
  const usage = useStorageUsage();
  const device = useDevice();
  const card = { backgroundColor: c.card, borderRadius: 22, marginTop: space.inset, padding: space.inset } as const;

  const head = (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
      <Text style={{ fontSize: 17, fontWeight: "700", color: c.text }}>O meu armazenamento</Text>
      <Pressable accessibilityRole="button" onPress={() => router.navigate("/ficheiros")} hitSlop={12}>
        <Text style={{ fontSize: 14, color: c.muted }}>Ver detalhes</Text>
      </Pressable>
    </View>
  );

  if (!usage) {
    return (
      <View style={card}>
        {head}
        {storageAvailable ? (
          <Loading compact size="small" label="A medir o armazenamento…" />
        ) : (
          <Text style={{ fontSize: 14, color: c.muted, marginTop: space.inset }}>O espaço do telefone só se mede na aplicação Android instalada.</Text>
        )}
      </View>
    );
  }

  const used = usage.total - usage.free;
  const share = Math.min(1, Math.max(0, used / usage.total));
  const percent = Math.round(share * 100);
  const state =
    share >= 0.95
      ? { color: "#d64545", text: "Armazenamento cheio. Elimina ficheiros para voltares a ter espaço." }
      : share >= 0.9
        ? { color: "#d64545", text: "Quase cheio. Convém libertar espaço." }
        : share >= 0.75
          ? { color: "#e08a1e", text: "A ficar com pouco espaço." }
          : { color: "#1d6fe0", text: "Há bastante espaço livre." };

  // What the Omnia can see, from the phone's real libraries.
  const sum = (list: { size: number }[]) => list.reduce((total, f) => total + f.size, 0);
  const parts = [
    { name: "Fotografias", bytes: sum(device.photos), color: "#f0a020" },
    { name: "Vídeos", bytes: sum(device.videos), color: "#e5484d" },
    { name: "Música", bytes: sum(device.music), color: "#8275e0" },
    { name: "Documentos", bytes: sum(device.documents), color: "#2f86de" },
  ].filter((p) => p.bytes > 0);

  return (
    <View style={card}>
      {head}
      <Text style={{ fontSize: 14, color: c.muted, marginTop: space.inset }}>
        <Text style={{ fontSize: 30, fontWeight: "700", color: c.text }}>{bytesText(used)}</Text> de {bytesText(usage.total)} utilizados
      </Text>
      <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: percent }} style={{ height: 8, borderRadius: 4, backgroundColor: c.search, marginTop: space.inset, overflow: "hidden" }}>
        <View style={{ width: `${Math.max(share * 100, used > 0 ? 1 : 0)}%`, height: 8, backgroundColor: state.color }} />
      </View>
      <Text style={{ fontSize: 13, color: c.muted, marginTop: space.stack }}>
        {percent}% do espaço utilizado · {bytesText(usage.free)} livres
      </Text>
      <Text style={{ fontSize: 14, fontWeight: "600", color: state.color, marginTop: space.stack }}>{state.text}</Text>
      {parts.map((p) => (
        <View key={p.name} style={{ flexDirection: "row", alignItems: "center", gap: space.item, marginTop: space.stack }}>
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: p.color }} />
          <Text style={{ flex: 1, fontSize: 14, color: c.text }}>{p.name}</Text>
          <Text style={{ fontSize: 14, color: c.muted }}>{bytesText(p.bytes)}</Text>
        </View>
      ))}
    </View>
  );
}

export default function PerfilScreen() {
  const insets = useTabInsets();
  const c = useSurface();
  const explain = (id: InfoId) => () => {
    tick();
    showInfo(id);
  };
  const unread = useUnreadCount();
  const { account, signedIn } = useAccount();
  const avatar = useAvatar();
  const choosePhoto = () =>
    pickAvatar().catch(() =>
      showPanel({ icon: glyph("exclamationmark.triangle", "warning"), title: "Não foi possível mudar a fotografia", text: "Tenta outra vez com outra imagem." }),
    );
  const editProfile = () => {
    tick();
    showPanel({
      icon: glyph("person", "person"),
      title: "Fotografia de perfil",
      text: "Escolhe uma imagem do telefone para ser a tua fotografia.",
      choices: [
        { label: avatar ? "Escolher outra fotografia" : "Escolher fotografia", onPress: () => void choosePhoto() },
        ...(avatar ? [{ label: "Remover fotografia", danger: true, onPress: () => void removeAvatar() }] : []),
      ],
    });
  };
  const { myId } = useCloud();
  const leave = () => {
    tick();
    showPanel({
      icon: glyph("rectangle.portrait.and.arrow.right", "logout"),
      title: "Terminar sessão?",
      text: "Os teus ficheiros continuam guardados na tua conta. Para voltares a entrar precisas do número de telefone e da senha.",
      choices: [
        { label: "Terminar sessão", danger: true, onPress: () => void signOut() },
        { label: "Cancelar", onPress: () => {} },
      ],
    });
  };
  const card = { backgroundColor: c.card, borderRadius: 22, marginTop: space.inset } as const;

  const subtitleOf = (row: Row) => (row.href === "/notificacoes" && unread ? `${unread} por ler` : row.subtitle);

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
          style={{ flexDirection: "row", alignItems: "center", gap: space.inset, minHeight: subtitleOf(row) ? 62 : 52, paddingHorizontal: space.inset }}
        >
          <SymbolView name={row.icon} size={24} tintColor={color} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, fontWeight: "500", color: c.text }}>{row.title}</Text>
            {subtitleOf(row) ? <Text style={{ fontSize: 13, color: c.muted, marginTop: 2 }}>{subtitleOf(row)}</Text> : null}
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

      {/* Who is using the app: avatar and name on the left, one small button on the right. */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.inset, marginTop: space.group }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Mudar a fotografia de perfil" onPress={editProfile}>
          <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: c.search, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
            {avatar ? <Image source={{ uri: avatar }} style={{ width: 64, height: 64 }} contentFit="cover" /> : <SymbolView name={glyph("person", "person")} size={32} tintColor={c.muted} />}
          </View>
          <View style={{ position: "absolute", right: -2, bottom: -2, width: 24, height: 24, borderRadius: 12, backgroundColor: "#3b3fe0", alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: c.page }}>
            <SymbolView name={glyph("camera.fill", "photo_camera")} size={12} tintColor="#ffffff" />
          </View>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={{ fontSize: 22, fontWeight: "700", color: c.text }}>{signedIn && account ? account.name : "Olá"}</Text>
          <Text numberOfLines={1} style={{ fontSize: 14, color: c.muted, marginTop: 2 }}>{signedIn ? `Omnia ID · ${myId}` : "Omnia ID · Não associado"}</Text>
          <Pressable accessibilityRole="button" onPress={editProfile} hitSlop={8}>
            <Text style={{ fontSize: 14, color: c.muted, marginTop: 4 }}>Editar perfil</Text>
          </Pressable>
        </View>
        {signedIn ? null : (
          <View style={{ gap: 6, alignItems: "flex-end" }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Criar conta Omnia"
              onPress={() => {
                tick();
                router.push("/criar-conta");
              }}
              style={{ backgroundColor: "#3b3fe0", borderRadius: 20, minHeight: 40, paddingHorizontal: space.inset, justifyContent: "center" }}
            >
              <Text style={{ fontSize: 15, fontWeight: "600", color: "#ffffff" }}>Criar conta</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Entrar na Omnia"
              onPress={() => {
                tick();
                router.push("/entrar");
              }}
              hitSlop={8}
            >
              <Text style={{ fontSize: 14, fontWeight: "600", color: c.muted }}>Entrar</Text>
            </Pressable>
          </View>
        )}
      </View>

      <StorageCard />

      {group(services, PURPLE)}
      {group(settings, c.muted)}

      {signedIn ? (
        <Pressable accessibilityRole="button" onPress={leave} style={{ alignItems: "center", paddingTop: space.group, paddingBottom: space.stack }}>
          <Text style={{ fontSize: 16, fontWeight: "600", color: RED }}>Terminar sessão</Text>
        </Pressable>
      ) : null}
      <Text style={{ fontSize: 12, color: c.muted, textAlign: "center" }}>Omnia · A tua vida digital, num só lugar.</Text>
    </ScrollView>
  );
}
