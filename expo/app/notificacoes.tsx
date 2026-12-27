import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { type Alert, type AlertKind, clearAlerts, markAllRead, markRead, removeAlert, timeAgo, useAlerts } from "@/lib/alerts";
import { type Glyph, glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { useNotificationPermission } from "@/lib/os/notifications";
import { showPanel } from "@/lib/panel";
import { useTabInsets } from "@/lib/tabInsets";
import { space, useAppColorScheme } from "@/lib/theme";

type Filter = "all" | "unread" | "important";
const filters: { id: Filter; label: string }[] = [
  { id: "all", label: "Todas" },
  { id: "unread", label: "Não lidas" },
  { id: "important", label: "Importantes" },
];

const looks: Record<AlertKind, { icon: Glyph; color: string }> = {
  copy: { icon: glyph("doc.on.doc", "content_copy"), color: "#1d6fe0" },
  move: { icon: glyph("folder", "drive_file_move"), color: "#1d6fe0" },
  delete: { icon: glyph("trash", "delete"), color: "#d64545" },
  upload: { icon: glyph("icloud.and.arrow.up", "cloud_upload"), color: "#1d6fe0" },
  download: { icon: glyph("icloud.and.arrow.down", "cloud_download"), color: "#1a9e6e" },
  share: { icon: glyph("person.2", "group"), color: "#7a78dc" },
  newFiles: { icon: glyph("photo.on.rectangle", "photo_library"), color: "#f0a020" },
  import: { icon: glyph("square.and.arrow.down", "download"), color: "#1a9e6e" },
  info: { icon: glyph("megaphone", "campaign"), color: "#6b6b70" },
};

const icons = { back: glyph("chevron.left", "arrow_back"), more: glyph("ellipsis", "more_vert"), bell: glyph("bell", "notifications") };

export default function NotificationsScreen() {
  const insets = useTabInsets();
  const c = useSurface();
  const dark = useAppColorScheme() === "dark";
  const blue = dark ? "#74b0ff" : "#1d6fe0";
  const onBlue = dark ? "#0d0d0d" : "#ffffff";
  const alerts = useAlerts();
  const phone = useNotificationPermission();
  const [filter, setFilter] = useState<Filter>("all");

  const shown = alerts.filter((a) => (filter === "unread" ? !a.read : filter === "important" ? a.important : true));
  const round = { width: 46, height: 46, borderRadius: 23, backgroundColor: c.search, alignItems: "center", justifyContent: "center" } as const;

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/"));
  const menu = () =>
    showPanel({
      icon: icons.bell,
      title: "Notificações",
      text: "O que queres fazer com os avisos?",
      choices: [
        { label: "Marcar tudo como lido", onPress: markAllRead },
        { label: "Limpar todas", danger: true, onPress: clearAlerts },
      ],
    });
  const open = (alert: Alert) => {
    tick();
    markRead(alert.id);
  };
  const options = (alert: Alert) =>
    showPanel({
      icon: looks[alert.kind].icon,
      title: alert.title,
      text: alert.text,
      choices: [{ label: "Eliminar este aviso", danger: true, onPress: () => removeAlert(alert.id) }],
    });

  const empty =
    filter === "unread" ? "Não tens avisos por ler." : filter === "important" ? "Não há avisos importantes." : "Ainda não há avisos. Quando uma cópia ou transferência terminar, ou chegarem ficheiros novos, aparece aqui.";

  return (
    <View style={{ flex: 1, backgroundColor: c.page }}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingTop: insets.top + space.stack, paddingBottom: insets.bottom + space.group, paddingHorizontal: space.margin }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Voltar" onPress={goBack} style={round}>
            <SymbolView name={icons.back} size={24} tintColor={c.text} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Mais opções" onPress={() => { tick(); menu(); }} style={round}>
            <SymbolView name={icons.more} size={24} tintColor={c.text} />
          </Pressable>
        </View>

        {!phone.allowed && phone.state !== "unknown" ? (
          <View style={{ backgroundColor: c.card, borderRadius: 22, padding: space.inset, marginTop: space.margin }}>
            <Text style={{ fontSize: 16, fontWeight: "700", color: c.text }}>Receber avisos no telefone</Text>
            <Text style={{ fontSize: 14, color: c.muted, marginTop: space.stack }}>
              Sabe quando uma cópia ou transferência termina, mesmo com o Starbook fechado.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                tick();
                if (phone.state === "denied") phone.openSettings();
                else void phone.ask();
              }}
              style={{ alignSelf: "flex-start", minHeight: 44, borderRadius: 22, backgroundColor: blue, paddingHorizontal: space.margin, justifyContent: "center", marginTop: space.inset }}
            >
              <Text style={{ fontSize: 15, fontWeight: "700", color: onBlue }}>{phone.state === "denied" ? "Abrir definições" : "Ativar avisos"}</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={{ backgroundColor: c.card, borderRadius: 26, padding: space.margin, marginTop: space.margin }}>
          <Text accessibilityRole="header" style={{ fontSize: 24, fontWeight: "700", color: c.text }}>Notificações</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.item, marginTop: space.inset }}>
            {filters.map((f) => {
              const on = filter === f.id;
              return (
                <Pressable
                  key={f.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  onPress={() => {
                    tick();
                    setFilter(f.id);
                  }}
                  style={{ minHeight: 40, borderRadius: 20, paddingHorizontal: space.inset, justifyContent: "center", backgroundColor: on ? blue + "26" : c.search }}
                >
                  <Text style={{ fontSize: 14, fontWeight: "600", color: on ? blue : c.text }}>{f.label}</Text>
                </Pressable>
              );
            })}
          </View>

          {shown.length === 0 ? (
            <Text style={{ fontSize: 15, color: c.muted, textAlign: "center", paddingVertical: space.pause }}>{empty}</Text>
          ) : (
            shown.map((alert) => {
              const look = looks[alert.kind];
              return (
                <Pressable
                  key={alert.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${alert.title}. ${alert.text}`}
                  onPress={() => open(alert)}
                  onLongPress={() => options(alert)}
                  style={{ flexDirection: "row", gap: space.inset, paddingVertical: space.inset, marginTop: space.stack, borderTopWidth: 1, borderTopColor: c.search }}
                >
                  <SymbolView name={look.icon} size={26} tintColor={alert.important ? "#d64545" : look.color} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 17, fontWeight: alert.read ? "600" : "700", color: c.text }}>{alert.title}</Text>
                    <Text style={{ fontSize: 15, color: c.muted, marginTop: 4 }}>{alert.text}</Text>
                    <Text style={{ fontSize: 13, color: c.muted, marginTop: space.stack }}>
                      {timeAgo(alert.at)} · {alert.category}
                    </Text>
                  </View>
                  {!alert.read ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: blue, marginTop: 8 }} /> : null}
                </Pressable>
              );
            })
          )}
        </View>
      </ScrollView>
    </View>
  );
}
