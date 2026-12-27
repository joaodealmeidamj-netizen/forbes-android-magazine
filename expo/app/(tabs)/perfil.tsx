import Constants from "expo-constants";
import { Image } from "expo-image";
import { router, useFocusEffect } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useState } from "react";
import { Modal, Pressable, ScrollView, Share, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Loading } from "@/components/Loading";
import { PostGrid, useMyPosts } from "@/components/ProfilePosts";
import { setDisplayName, signOut, useAccount } from "@/lib/account";
import * as api from "@/lib/api.gen";
import { errorText } from "@/lib/social";
import { pickAvatar, removeAvatar, useAvatar } from "@/lib/avatar";
import { useUnreadCount } from "@/lib/alerts";
import { APPEARANCES, setAppearance, useAppearance } from "@/lib/appearance";
import { type KnownAccount, forgetAccount, useKnownAccounts } from "@/lib/accounts";
import { maskedPhone } from "@/lib/accountList";
import { useAppLock } from "@/lib/appLock";
import { useCloud } from "@/lib/cloud";
import { useDevice } from "@/lib/device";
import { type Glyph, glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { type InfoId, showInfo, showPanel } from "@/lib/panel";
import { bytesText, storageAvailable, useStorageUsage } from "@/lib/storage";
import { useTabInsets } from "@/lib/tabInsets";
import { space } from "@/lib/theme";

const RED = "#d64545";

type Row = { title: string; subtitle?: string; icon: Glyph; href?: "/bloqueio" | "/privacidade" | "/politica" | "/ficheiros" | "/notificacoes" | "/guardados" | "/amigos"; info?: InfoId; act?: "blocked" | "appearance" };

// The settings, in groups, so each thing is easy to find.
const groups: { title: string; rows: Row[] }[] = [
  {
    title: "Conta",
    rows: [
      { title: "Guardados", subtitle: "As publicações que guardaste", icon: glyph("bookmark", "bookmark"), href: "/guardados" },
      { title: "Pessoas bloqueadas", icon: glyph("hand.raised", "block"), act: "blocked" },
    ],
  },
  {
    title: "Privacidade e segurança",
    rows: [
      { title: "Bloqueio da app", icon: glyph("lock", "lock"), href: "/bloqueio" },
      { title: "Privacidade e segurança", icon: glyph("checkmark.shield", "verified_user"), href: "/privacidade" },
    ],
  },
  {
    title: "Preferências",
    rows: [
      { title: "Notificações", icon: glyph("bell", "notifications"), href: "/notificacoes" },
      { title: "Aparência", icon: glyph("circle.lefthalf.filled", "contrast"), act: "appearance" },
      { title: "Idioma e região", icon: glyph("globe", "language"), info: "idioma" },
    ],
  },
  {
    title: "Sobre",
    rows: [
      { title: "Ajuda e suporte", icon: glyph("questionmark.circle", "help"), info: "ajuda" },
      { title: "Sobre o Starbook", icon: glyph("info.circle", "info"), href: "/politica" },
    ],
  },
];

/** A round picture for an account: the photo when there is one, otherwise the first letter of the name. */
function AccountAvatar({ name, uri }: { name: string; uri?: string | null }) {
  const c = useSurface();
  return (
    <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: "#3b3fe033", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
      {uri ? <Image source={{ uri }} style={{ width: 44, height: 44 }} contentFit="cover" /> : <Text style={{ fontSize: 18, fontWeight: "700", color: c.text }}>{(name.trim()[0] ?? "?").toUpperCase()}</Text>}
    </View>
  );
}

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

  // What the Starbook can see, from the phone's real libraries.
  const sum = (list: { size: number }[]) => list.reduce((total, f) => total + f.size, 0);
  const parts = [
    { name: "Fotografias", bytes: sum(device.photos), color: "#f0a020" },
    { name: "Vídeos", bytes: sum(device.videos), color: "#e5484d" },
    { name: "Música", bytes: sum(device.music), color: "#8275e0" },
    { name: "Documentos", bytes: sum(device.documents), color: "#2f86de" },
  ].filter((p) => p.bytes > 0);

  // The bar shows the same parts as the list below; what the libraries do not account for is "Outros" (apps, system).
  const rest = used - parts.reduce((total, p) => total + p.bytes, 0);
  const segments = rest > usage.total * 0.01 ? [...parts, { name: "Outros", bytes: rest, color: "#8b93a1" }] : parts;

  return (
    <View style={card}>
      {head}
      <Text style={{ fontSize: 14, color: c.muted, marginTop: space.inset }}>
        <Text style={{ fontSize: 30, fontWeight: "700", color: c.text }}>{bytesText(used)}</Text> de {bytesText(usage.total)} utilizados
      </Text>
      <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: percent }} style={{ height: 10, borderRadius: 5, backgroundColor: c.search, marginTop: space.inset, overflow: "hidden", flexDirection: "row" }}>
        {segments.map((p) => (
          <View key={p.name} style={{ width: `${Math.max((p.bytes / usage.total) * 100, 0.6)}%`, height: 10, backgroundColor: p.color }} />
        ))}
      </View>
      <Text style={{ fontSize: 13, color: c.muted, marginTop: space.stack }}>
        {percent}% do espaço utilizado · {bytesText(usage.free)} livres
      </Text>
      <Text style={{ fontSize: 14, fontWeight: "600", color: state.color, marginTop: space.stack }}>{state.text}</Text>
      {segments.map((p) => (
        <View key={p.name} style={{ flexDirection: "row", alignItems: "center", gap: space.item, marginTop: space.stack }}>
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: p.color }} />
          <Text style={{ flex: 1, fontSize: 14, color: c.text }}>{p.name}</Text>
          <Text style={{ fontSize: 14, color: c.muted }}>{bytesText(p.bytes)}</Text>
        </View>
      ))}
      {share >= 0.75 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Libertar espaço"
          onPress={() => {
            tick();
            router.push("/limpeza");
          }}
          style={{ marginTop: space.inset, backgroundColor: state.color, borderRadius: 20, minHeight: 44, alignItems: "center", justifyContent: "center" }}
        >
          <Text style={{ fontSize: 15, fontWeight: "600", color: "#ffffff" }}>Libertar espaço</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export default function PerfilScreen() {
  const insets = useTabInsets();
  const safe = useSafeAreaInsets();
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
      text: "É o nome que os outros leem nas tuas publicações e comentários. É só texto: ninguém lhe toca para ver um perfil, e o teu telefone e o teu ID Starbook nunca aparecem.",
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
          text: count === 0 ? "Não bloqueaste ninguém." : `Bloqueaste ${count} ${count === 1 ? "pessoa" : "pessoas"}. Os nomes não se mostram: o Starbook não tem perfis e algumas pessoas são anónimas.`,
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
  const appearance = useAppearance();
  const { width } = useWindowDimensions();
  const [tab, setTab] = useState<"mine" | "saved" | "storage" | null>(null);
  const [menu, setMenu] = useState(false);
  const known = useKnownAccounts();
  const [viewing, setViewing] = useState(false);
  const mine = useMyPosts("mine");
  const saved = useMyPosts("saved");
  const [joined, setJoined] = useState<number | null>(null);
  useFocusEffect(
    useCallback(() => {
      void mine.reload();
      void saved.reload();
      if (signedIn) api.listCommunities().then((r) => setJoined(r.communities.filter((x) => x.joined).length)).catch(() => {});
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [signedIn]),
  );
  const current = tab ?? (signedIn ? "mine" : "storage");
  const starsReceived = (mine.posts ?? []).reduce((total, p) => total + p.stars, 0);
  const chooseAppearance = () =>
    showPanel({
      icon: glyph("circle.lefthalf.filled", "contrast"),
      title: "Aparência",
      text: "Escolhe como o Starbook se vê. A escolha fica guardada neste telefone.",
      choices: APPEARANCES.map((a) => ({ label: a.value === appearance ? `${a.label} ✓` : a.label, onPress: () => setAppearance(a.value) })),
    });
  const shareProfile = () => {
    tick();
    void Share.share({ message: `${account?.name ?? "Eu"} está no Starbook. Starbook ID: ${myId}` }).catch(() => {});
  };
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
  const forgetFromList = (k: KnownAccount) =>
    showPanel({
      icon: glyph("person.crop.circle.badge.minus", "person_remove"),
      title: `Tirar ${k.name} da lista?`,
      text: "A conta não é apagada. Só deixa de aparecer aqui, e podes voltar a entrar nela com o número e a senha.",
      choices: [{ label: "Tirar da lista", danger: true, onPress: () => forgetAccount(k.phone) }],
    });

  const subtitleOf = (row: Row) =>
    row.href === "/notificacoes" && unread
      ? `${unread} por ler`
      : row.href === "/bloqueio"
        ? lock.enabled
          ? "Ligado"
          : "Desligado"
        : row.act === "appearance"
          ? (APPEARANCES.find((a) => a.value === appearance)?.label ?? "")
          : row.subtitle;

  const group = (rows: Row[], color: string, title?: string) => (
    <View style={{ marginTop: space.inset }}>
      {title ? <Text style={{ fontSize: 13, fontWeight: "600", color: c.muted, marginLeft: space.stack, marginBottom: -space.stack + 2, textTransform: "uppercase" }}>{title}</Text> : null}
      <View style={{ ...card, marginTop: space.stack, paddingVertical: space.stack }}>
        {rows.map((row) => (
          <Pressable
            key={row.title}
            accessibilityRole="button"
            accessibilityLabel={row.title}
            onPress={() => {
              setMenu(false);
              if (row.act === "blocked") return manageBlocked();
              if (row.act === "appearance") return chooseAppearance();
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
    </View>
  );

  const stat = (value: string, label: string) => (
    <View style={{ flex: 1, alignItems: "center" }}>
      <Text style={{ fontSize: 20, fontWeight: "700", color: c.text }}>{value}</Text>
      <Text style={{ fontSize: 13, color: c.muted, marginTop: 2 }}>{label}</Text>
    </View>
  );
  const count = (n: number | null, more = false) => (n === null ? "–" : more ? `${n}+` : String(n));
  const tabs: { id: "mine" | "saved" | "storage"; label: string }[] = [
    ...(signedIn ? [{ id: "mine" as const, label: "Publicações" }, { id: "saved" as const, label: "Guardados" }] : []),
    { id: "storage", label: "Armazenamento" },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.page }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingTop: insets.top + space.stack, paddingBottom: insets.bottom + space.group, paddingHorizontal: space.margin }}
    >
      {/* The top bar: whose profile it is (touch it to change account), the alerts and the menu. */}
      <View style={{ flexDirection: "row", alignItems: "center", minHeight: 48 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={signedIn && account ? `${account.name}. Mudar de conta` : "Contas"}
          onPress={() => {
            tick();
            setMenu(true);
          }}
          style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 6, minHeight: 48 }}
        >
          <Text accessibilityRole="header" numberOfLines={1} style={{ flexShrink: 1, fontSize: 24, fontWeight: "700", color: c.text }}>{signedIn && account ? account.name : "Perfil"}</Text>
          <SymbolView name={glyph("chevron.down", "keyboard_arrow_down")} size={22} tintColor={c.text} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={unread ? `Notificações, ${unread} por ler` : "Notificações"}
          onPress={() => {
            tick();
            router.push("/notificacoes");
          }}
          hitSlop={6}
          style={{ width: 46, height: 46, alignItems: "center", justifyContent: "center" }}
        >
          <SymbolView name={glyph("bell", "notifications")} size={26} tintColor={c.text} />
          {unread ? <View style={{ position: "absolute", top: 10, right: 11, width: 10, height: 10, borderRadius: 5, backgroundColor: RED, borderWidth: 2, borderColor: c.page }} /> : null}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Menu"
          onPress={() => {
            tick();
            setMenu(true);
          }}
          hitSlop={6}
          style={{ width: 46, height: 46, alignItems: "center", justifyContent: "center", marginRight: -8 }}
        >
          <SymbolView name={glyph("line.3.horizontal", "menu")} size={28} tintColor={c.text} />
        </Pressable>
      </View>

      {/* Who is using the app: the photo (touch it to see it big), the name, and the counters of what they did. */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.inset, marginTop: space.group }}>
        <Pressable accessibilityRole="button" accessibilityLabel={avatar ? "Ver a fotografia de perfil" : "Escolher fotografia de perfil"} onPress={() => (avatar ? setViewing(true) : editProfile())}>
          <View style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: c.search, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
            {avatar ? <Image source={{ uri: avatar }} style={{ width: 88, height: 88 }} contentFit="cover" /> : <SymbolView name={glyph("person", "person")} size={42} tintColor={c.muted} />}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Mudar a fotografia de perfil"
            onPress={editProfile}
            hitSlop={8}
            style={{ position: "absolute", right: -2, bottom: -2, width: 28, height: 28, borderRadius: 14, backgroundColor: "#3b3fe0", alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: c.page }}
          >
            <SymbolView name={glyph("camera.fill", "photo_camera")} size={14} tintColor="#ffffff" />
          </Pressable>
        </Pressable>
        {signedIn ? (
          <View style={{ flex: 1, flexDirection: "row" }}>
            {stat(count(mine.posts && mine.posts.length), "publicações")}
            {stat(count(mine.posts && starsReceived), "estrelas")}
            {stat(count(joined), "comunidades")}
          </View>
        ) : null}
      </View>

      <Text numberOfLines={1} style={{ fontSize: 20, fontWeight: "700", color: c.text, marginTop: space.item }}>{signedIn && account ? account.name : "Olá"}</Text>
      <Text numberOfLines={1} style={{ fontSize: 14, color: c.muted, marginTop: 2 }}>{signedIn ? `Starbook ID · ${myId}` : "Starbook ID · Não associado"}</Text>

      {signedIn ? (
        <View style={{ flexDirection: "row", gap: space.stack, marginTop: space.item }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Editar perfil" onPress={editProfile} style={{ flex: 1, backgroundColor: c.search, borderRadius: 20, minHeight: 40, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontSize: 15, fontWeight: "600", color: c.text }}>Editar perfil</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Partilhar perfil" onPress={shareProfile} style={{ flex: 1, backgroundColor: c.search, borderRadius: 20, minHeight: 40, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontSize: 15, fontWeight: "600", color: c.text }}>Partilhar perfil</Text>
          </Pressable>
        </View>
      ) : (
        <View style={{ marginTop: space.item, gap: space.stack }}>
          <Text style={{ fontSize: 14, color: c.muted }}>Com uma conta Starbook podes publicar, comentar, dar estrelas, guardar publicações e entrar em comunidades.</Text>
          <View style={{ flexDirection: "row", gap: space.stack }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Criar conta Starbook"
              onPress={() => {
                tick();
                router.push("/numero");
              }}
              style={{ flex: 1, backgroundColor: "#3b3fe0", borderRadius: 20, minHeight: 40, alignItems: "center", justifyContent: "center" }}
            >
              <Text style={{ fontSize: 15, fontWeight: "600", color: "#ffffff" }}>Criar conta</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Entrar no Starbook"
              onPress={() => {
                tick();
                router.push("/numero");
              }}
              style={{ flex: 1, backgroundColor: c.search, borderRadius: 20, minHeight: 40, alignItems: "center", justifyContent: "center" }}
            >
              <Text style={{ fontSize: 15, fontWeight: "600", color: c.text }}>Entrar</Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* Publicações, Guardados and Definições, one under the other as tabs. */}
      <View accessibilityRole="tablist" style={{ flexDirection: "row", marginTop: space.margin, borderBottomWidth: 1, borderBottomColor: c.search }}>
        {tabs.map((t) => (
          <Pressable
            key={t.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: current === t.id }}
            onPress={() => {
              tick();
              setTab(t.id);
            }}
            style={{ flex: 1, alignItems: "center", paddingVertical: space.item, borderBottomWidth: 2, borderBottomColor: current === t.id ? c.text : "transparent", marginBottom: -1 }}
          >
            <Text style={{ fontSize: 15, fontWeight: current === t.id ? "700" : "500", color: current === t.id ? c.text : c.muted }}>{t.label}</Text>
          </Pressable>
        ))}
      </View>

      {current === "mine" ? (
        <View style={{ marginTop: space.inset }}>
          <PostGrid posts={mine.posts} width={width - space.margin * 2} empty="Ainda não publicaste nada. Toca em + no Início para a tua primeira publicação." />
        </View>
      ) : null}
      {current === "saved" ? (
        <View style={{ marginTop: space.inset }}>
          <PostGrid posts={saved.posts} width={width - space.margin * 2} empty="Ainda não guardaste nada. Toca no marcador de uma publicação para a guardares aqui." />
        </View>
      ) : null}
      {current === "storage" ? <StorageCard /> : null}

      {/* The company, as on the opening screen. */}
      <View accessible accessibilityLabel="from SUWISH" style={{ alignItems: "center", gap: 6, marginTop: space.group }}>
        <Text style={{ fontSize: 13, color: c.muted }}>from</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Image source={require("../../assets/suwish-mark.png")} contentFit="contain" style={{ width: 26, height: 25 }} />
          <Image source={require("../../assets/suwish-name.png")} contentFit="contain" tintColor={c.text} style={{ width: 102, height: 16 }} />
        </View>
        <Text style={{ fontSize: 12, color: c.muted }}>Versão {Constants.expoConfig?.version ?? ""}</Text>
      </View>
      <Modal visible={menu} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setMenu(false)}>
        <Pressable accessibilityLabel="Fechar o menu" onPress={() => setMenu(false)} style={{ flex: 1, backgroundColor: "#00000066", alignItems: "flex-end" }}>
          <Pressable onPress={() => {}} style={{ width: Math.min(width * 0.88, 420), height: "100%", backgroundColor: c.page, borderTopLeftRadius: 28, borderBottomLeftRadius: 28 }}>
            <ScrollView contentContainerStyle={{ paddingTop: safe.top + space.stack, paddingBottom: safe.bottom + space.group, paddingHorizontal: space.margin }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 48 }}>
                <Text accessibilityRole="header" style={{ fontSize: 24, fontWeight: "700", color: c.text }}>Menu</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Fechar" onPress={() => setMenu(false)} hitSlop={10} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", marginRight: -8 }}>
                  <SymbolView name={glyph("xmark", "close")} size={22} tintColor={c.text} />
                </Pressable>
              </View>

              <Text style={{ fontSize: 13, fontWeight: "600", color: c.muted, marginLeft: space.stack, marginTop: space.inset, textTransform: "uppercase" }}>Contas</Text>
              <View style={{ ...card, marginTop: space.stack, paddingVertical: space.stack }}>
                {signedIn && account ? (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: space.inset, minHeight: 68, paddingHorizontal: space.inset }}>
                    <AccountAvatar name={account.name} uri={avatar} />
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: "700", color: c.text }}>{account.name}</Text>
                      <Text numberOfLines={1} style={{ fontSize: 13, color: c.muted, marginTop: 2 }}>Conta atual · {myId}</Text>
                    </View>
                    <SymbolView name={glyph("checkmark.circle.fill", "check_circle")} size={24} tintColor="#3b3fe0" />
                  </View>
                ) : null}
                {known
                  .filter((k) => !(signedIn && account && k.phone === account.phone))
                  .map((k) => (
                    <Pressable
                      key={k.phone}
                      accessibilityRole="button"
                      accessibilityLabel={`Entrar na conta de ${k.name}`}
                      onPress={() => {
                        tick();
                        setMenu(false);
                        router.push({ pathname: "/entrar", params: { phone: k.phone, fixed: "1" } });
                      }}
                      onLongPress={() => forgetFromList(k)}
                      style={{ flexDirection: "row", alignItems: "center", gap: space.inset, minHeight: 68, paddingHorizontal: space.inset }}
                    >
                      <AccountAvatar name={k.name} />
                      <View style={{ flex: 1 }}>
                        <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: "600", color: c.text }}>{k.name}</Text>
                        <Text numberOfLines={1} style={{ fontSize: 13, color: c.muted, marginTop: 2 }}>+244 {maskedPhone(k.phone)}</Text>
                      </View>
                      <Pressable accessibilityRole="button" accessibilityLabel={`Opções de ${k.name}`} onPress={() => forgetFromList(k)} hitSlop={8} style={{ padding: space.stack }}>
                        <SymbolView name={glyph("ellipsis", "more_horiz")} size={22} tintColor={c.muted} />
                      </Pressable>
                    </Pressable>
                  ))}
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    tick();
                    setMenu(false);
                    router.push("/numero");
                  }}
                  style={{ flexDirection: "row", alignItems: "center", gap: space.inset, minHeight: 60, paddingHorizontal: space.inset }}
                >
                  <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.search, alignItems: "center", justifyContent: "center" }}>
                    <SymbolView name={glyph("plus", "add")} size={22} tintColor={c.text} />
                  </View>
                  <Text style={{ flex: 1, fontSize: 16, fontWeight: "600", color: c.text }}>{signedIn ? "Entrar noutra conta" : "Entrar"}</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    tick();
                    setMenu(false);
                    router.push("/numero");
                  }}
                  style={{ flexDirection: "row", alignItems: "center", gap: space.inset, minHeight: 60, paddingHorizontal: space.inset }}
                >
                  <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: "#3b3fe0", alignItems: "center", justifyContent: "center" }}>
                    <SymbolView name={glyph("person.badge.plus", "person_add")} size={22} tintColor="#ffffff" />
                  </View>
                  <Text style={{ flex: 1, fontSize: 16, fontWeight: "600", color: c.text }}>Criar conta nova</Text>
                </Pressable>
              </View>

              {groups.filter((g) => signedIn || g.title !== "Conta").map((g) => <View key={g.title}>{group(g.rows, c.muted, g.title)}</View>)}

              {signedIn ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setMenu(false);
                    leave();
                  }}
                  style={{ ...card, flexDirection: "row", alignItems: "center", gap: space.inset, minHeight: 56, paddingHorizontal: space.inset }}
                >
                  <SymbolView name={glyph("rectangle.portrait.and.arrow.right", "logout")} size={24} tintColor={RED} />
                  <Text style={{ fontSize: 16, fontWeight: "600", color: RED }}>Terminar sessão</Text>
                </Pressable>
              ) : null}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={viewing} transparent animationType="fade" onRequestClose={() => setViewing(false)}>
        <Pressable accessibilityRole="button" accessibilityLabel="Fechar" onPress={() => setViewing(false)} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.92)", alignItems: "center", justifyContent: "center" }}>
          {avatar ? <Image source={{ uri: avatar }} style={{ width: width - 32, height: width - 32, borderRadius: (width - 32) / 2 }} contentFit="cover" /> : null}
        </Pressable>
      </Modal>
    </ScrollView>
  );
}
