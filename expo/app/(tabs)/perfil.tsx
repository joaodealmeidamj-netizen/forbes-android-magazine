import { Image } from "expo-image";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Pressable, ScrollView, Text, View } from "react-native";

import { Loading } from "@/components/Loading";
import { setDisplayName, signOut, useAccount } from "@/lib/account";
import * as api from "@/lib/api.gen";
import { errorText } from "@/lib/social";
import { pickAvatar, removeAvatar, useAvatar } from "@/lib/avatar";
import { useUnreadCount } from "@/lib/alerts";
import { useAppLock } from "@/lib/appLock";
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

type Row = { title: string; subtitle?: string; icon: Glyph; href?: "/bloqueio" | "/privacidade" | "/politica" | "/nuvem" | "/ficheiros" | "/notificacoes"; info?: InfoId; act?: "blocked" };

const services: Row[] = [
  { title: "Omnia Cloud", subtitle: "Sincronização e cópias de segurança", icon: glyph("cloud", "cloud"), href: "/nuvem" },
  { title: "Armazenamento", subtitle: "Gerir espaço e ficheiros", icon: glyph("externaldrive", "hard_drive"), href: "/ficheiros" },
];

const settings: Row[] = [
  { title: "Notificações", icon: glyph("bell", "notifications"), href: "/notificacoes" },
  { title: "Pessoas bloqueadas", icon: glyph("hand.raised", "block"), act: "blocked" },
  { title: "Bloqueio da app", icon: glyph("lock", "lock"), href: "/bloqueio" },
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
  const lock = useAppLock();
  const { account, signedIn } = useAccount();
  const avatar = useAvatar();
  const choosePhoto = () =>
    pickAvatar().catch(() =>
      showPanel({ icon: glyph("exclamationmark.triangle", "warning"), title: "Não foi possível mudar a fotografia", text: "Tenta outra vez com outra imagem." }),
    );
  const changeName = () =>
    showPanel({
      icon: glyph("person", "person"),
      title: "Nome nas publicações",
      text: "É o nome que os outros leem nas tuas publicações e comentários. É só texto: ninguém lhe toca para ver um perfil, e o teu telefone e o teu ID Omnia nunca aparecem.",
      input: {
        initial: account?.name,
        placeholder: "O teu nome",
        label: "Guardar",
        onSubmit: (name) =>
          void setDisplayName(name).catch((e) => showPanel({ icon: glyph("exclamationmark.triangle", "warning"), title: "Não foi possível mudar o nome", text: errorText(e) })),
      },
    });
  const manageBlocked = () => {
    tick();
    api
      .getBlockedCount()
      .then(({ count }) =>
        showPanel({
          icon: glyph("hand.raised", "block"),
          title: "Pessoas bloqueadas",
          text: count === 0 ? "Não bloqueaste ninguém." : `Bloqueaste ${count} ${count === 1 ? "pessoa" : "pessoas"}. Os nomes não se mostram: a Omnia não tem perfis e algumas pessoas são anónimas.`,
          choices: count === 0 ? [] : [{ label: "Desbloquear todas", danger: true, onPress: () => void api.unblockAll().catch((e) => showPanel({ icon: glyph("exclamationmark.triangle", "warning"), title: "Não foi possível desbloquear", text: errorText(e) })) }],
        }),
      )
      .catch((e) => showPanel({ icon: glyph("exclamationmark.triangle", "warning"), title: "Não foi possível ver", text: errorText(e) }));
  };
  const editProfile = () => {
    tick();
    showPanel({
      icon: glyph("person", "person"),
      title: "Perfil",
      text: "A fotografia fica só no teu telefone. O nome é o que aparece nas tuas publicações.",
      choices: [
        ...(signedIn ? [{ label: "Mudar o nome nas publicações", onPress: changeName }] : []),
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

  const subtitleOf = (row: Row) => (row.href === "/notificacoes" && unread ? `${unread} por ler` : row.href === "/bloqueio" ? (lock.enabled ? "Ligado" : "Desligado") : row.subtitle);

  const group = (rows: Row[], color: string) => (
    <View style={{ ...card, paddingVertical: space.stack }}>
      {rows.map((row) => (
        <Pressable
          key={row.title}
          accessibilityRole="button"
          accessibilityLabel={row.title}
          onPress={() => {
            if (row.act === "blocked") return manageBlocked();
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
      <Text accessibilityRole="header" style={{ fontSize: 24, fontWeight: "700", color: c.text }}>Perfil</Text>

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
      {/* The company, as on the opening screen. */}
      <View accessible accessibilityLabel="from SUWISH" style={{ alignItems: "center", gap: 6, marginTop: space.group }}>
        <Text style={{ fontSize: 13, color: c.muted }}>from</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Image source={require("../../assets/suwish-mark.png")} contentFit="contain" style={{ width: 26, height: 25 }} />
          <Image source={require("../../assets/suwish-name.png")} contentFit="contain" tintColor={c.text} style={{ width: 102, height: 16 }} />
        </View>
      </View>
    </ScrollView>
  );
}
