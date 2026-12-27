import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Pressable, ScrollView, Share, Text, View } from "react-native";

import { cancelShare, parseId, type Share as Sent, sendContent, shortDate, useCloud } from "@/lib/cloud";
import { glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { showPanel } from "@/lib/panel";
import { useTabInsets } from "@/lib/tabInsets";
import { space, useAppColorScheme } from "@/lib/theme";
import { useToast } from "@/components/ui/Toast";

// Interface only: sends stay on this phone, marked as waiting, until the Starbook Cloud server exists.
type Tab = "received" | "sent";

const icons = {
  back: glyph("chevron.left", "arrow_back"),
  send: glyph("paperplane.fill", "send"),
  share: glyph("square.and.arrow.up", "share"),
  inbox: glyph("tray", "inbox"),
  outbox: glyph("paperplane", "send"),
  more: glyph("ellipsis", "more_horiz"),
  folder: glyph("folder.fill", "folder"),
};

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace("/");
}

export default function SharedScreen() {
  const insets = useTabInsets();
  const c = useSurface();
  const toast = useToast();
  const dark = useAppColorScheme() === "dark";
  const blue = dark ? "#74b0ff" : "#1d6fe0";
  const onBlue = dark ? "#0d0d0d" : "#ffffff";
  const { myId, folders, sent } = useCloud();
  const [tab, setTab] = useState<Tab>("received");
  const card = { backgroundColor: c.card, borderRadius: 22 } as const;

  const shareId = () => Share.share({ message: `O meu ID no Starbook Cloud: ${myId}` }).catch(() => {});

  // Step 1 of sending: whose ID. A wrong one asks again, with the reason.
  const askId = (problem?: string) =>
    showPanel({
      icon: icons.send,
      title: "Enviar conteúdo",
      text: problem ?? "Escreve o ID de quem vai receber. Pede-o à pessoa: está em Nuvem, Ficheiros partilhados.",
      input: {
        placeholder: "ID, por exemplo OMN4829105",
        label: "Continuar",
        onSubmit: (text) => {
          const to = parseId(text);
          if (!to) return askId("Esse ID não parece certo. É OMN e a seguir só números, por exemplo OMN4829105.");
          if (to === myId) return askId("Esse é o teu próprio ID. Escreve o de outra pessoa.");
          askWhat(to);
        },
      },
    });

  // Step 2: what to send. Only cloud folders can be sent.
  const askWhat = (to: string) =>
    showPanel({
      icon: icons.folder,
      title: `Enviar para ${to}`,
      text: folders.length
        ? "Escolhe a pasta da nuvem que queres enviar."
        : "Ainda não tens pastas na nuvem. Cria uma na página Nuvem e volta aqui.",
      choices: folders.map((f) => ({
        label: f.name,
        onPress: () => {
          sendContent(to, f.name);
          setTab("sent");
          toast.show({ message: "Envio preparado" });
        },
      })),
    });

  const options = (item: Sent) =>
    showPanel({
      icon: icons.outbox,
      title: item.what,
      text: `Para ${item.to}. Vai ser entregue quando o Starbook Cloud estiver ligada.`,
      choices: [{ label: "Cancelar envio", danger: true, onPress: () => cancelShare(item.id) }],
    });

  const round = { width: 46, height: 46, borderRadius: 23, backgroundColor: c.search, alignItems: "center", justifyContent: "center" } as const;

  return (
    <View style={{ flex: 1, backgroundColor: c.page }}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingTop: insets.top + space.stack, paddingBottom: insets.bottom + space.group, paddingHorizontal: space.margin }}
      >
        <Pressable accessibilityRole="button" accessibilityLabel="Voltar" onPress={goBack} style={round}>
          <SymbolView name={icons.back} size={24} tintColor={c.text} />
        </Pressable>

        <Text accessibilityRole="header" style={{ fontSize: 30, fontWeight: "700", color: c.text, marginTop: space.item }}>
          Ficheiros partilhados
        </Text>
        <Text style={{ fontSize: 15, color: c.muted, marginTop: space.stack }}>
          Ficheiros partilhados entre amigos: recebe os deles e envia os teus com o ID.
        </Text>

        <View style={{ ...card, padding: space.margin, marginTop: space.margin }}>
          <Text style={{ fontSize: 13, color: c.muted }}>O teu ID</Text>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: space.stack }}>
            <Text selectable accessibilityLabel={`O teu ID é ${myId}`} style={{ fontSize: 26, fontWeight: "700", letterSpacing: 1, color: c.text }}>
              {myId}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Partilhar o meu ID" onPress={() => { tick(); shareId(); }} style={round}>
              <SymbolView name={icons.share} size={22} tintColor={c.text} />
            </Pressable>
          </View>
          <Text style={{ fontSize: 13, color: c.muted, marginTop: space.stack }}>Dá este ID a quem te quiser enviar ficheiros.</Text>
        </View>

        <View style={{ flexDirection: "row", backgroundColor: c.search, borderRadius: 18, padding: 4, marginTop: space.margin }}>
          {(
            [
              ["received", "Recebido"],
              ["sent", `Enviado${sent.length ? ` (${sent.length})` : ""}`],
            ] as const
          ).map(([id, label]) => (
            <Pressable
              key={id}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === id }}
              onPress={() => { tick(); setTab(id); }}
              style={{ flex: 1, minHeight: 44, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: tab === id ? c.card : "transparent" }}
            >
              <Text style={{ fontSize: 15, fontWeight: tab === id ? "700" : "500", color: tab === id ? c.text : c.muted }}>{label}</Text>
            </Pressable>
          ))}
        </View>

        <View style={{ ...card, marginTop: space.item }}>
          {tab === "received" ? (
            <View style={{ alignItems: "center", padding: space.group }}>
              <SymbolView name={icons.inbox} size={44} tintColor={c.muted} />
              <Text style={{ fontSize: 17, fontWeight: "700", color: c.text, marginTop: space.item }}>Nada recebido</Text>
              <Text style={{ fontSize: 14, color: c.muted, textAlign: "center", marginTop: space.stack }}>
                O conteúdo que outras pessoas te enviarem com o teu ID aparece aqui.
              </Text>
            </View>
          ) : sent.length === 0 ? (
            <View style={{ alignItems: "center", padding: space.group }}>
              <SymbolView name={icons.outbox} size={44} tintColor={c.muted} />
              <Text style={{ fontSize: 17, fontWeight: "700", color: c.text, marginTop: space.item }}>Nada enviado</Text>
              <Text style={{ fontSize: 14, color: c.muted, textAlign: "center", marginTop: space.stack }}>
                Toca em Enviar conteúdo para mandar uma pasta a outra pessoa.
              </Text>
            </View>
          ) : (
            sent.map((item, i) => (
              <View key={item.id} style={{ flexDirection: "row", alignItems: "center", gap: space.inset, minHeight: 68, paddingLeft: space.inset, borderTopWidth: i ? 1 : 0, borderTopColor: c.search }}>
                <SymbolView name={icons.folder} size={30} tintColor="#5b8def" />
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: "500", color: c.text }}>{item.what}</Text>
                  <Text numberOfLines={1} style={{ fontSize: 13, color: c.muted, marginTop: 2 }}>
                    Para {item.to} · {shortDate(item.at)} · À espera do servidor
                  </Text>
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel={`Opções de ${item.what}`} onPress={() => { tick(); options(item); }} hitSlop={8} style={{ padding: space.item }}>
                  <SymbolView name={icons.more} size={22} tintColor={c.text} />
                </Pressable>
              </View>
            ))
          )}
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => { tick(); askId(); }}
          style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.stack, minHeight: 56, borderRadius: 28, backgroundColor: blue, marginTop: space.margin }}
        >
          <SymbolView name={icons.send} size={20} tintColor={onBlue} />
          <Text style={{ fontSize: 16, fontWeight: "700", color: onBlue }}>Enviar conteúdo</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}
