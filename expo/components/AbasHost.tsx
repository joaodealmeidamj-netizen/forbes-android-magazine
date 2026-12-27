import { Image } from "expo-image";
import { useNavigationContainerRef } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, FadeOut, LinearTransition, ZoomIn, ZoomOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { type Aba, closeAba, closeAll, closeSwitcher, newAba, noteNavigation, setNavigationRef, switchTo, useAbas } from "@/lib/abas";
import { glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { space, useAppColorScheme } from "@/lib/theme";

const PURPLE = "#7a78dc";
const COLUMNS = 2;
const GAP = 14;

/**
 * Follows the navigation for the abas, shows the grid of open abas when asked, and marks the screen while an
 * anonymous aba is in front. Mounted once, at the top of the app.
 */
export function AbasHost() {
  const ref = useNavigationContainerRef();
  const { tabs, activeId, open } = useAbas();
  const insets = useSafeAreaInsets();
  const active = tabs.find((t) => t.id === activeId);

  useEffect(() => {
    setNavigationRef(ref as never);
    const stop = ref.addListener("state", noteNavigation);
    return () => {
      stop();
      setNavigationRef(null);
    };
  }, [ref]);

  return (
    <>
      {active?.anonymous ? (
        <View pointerEvents="none" style={{ position: "absolute", top: insets.top + 4, left: 0, right: 0, alignItems: "center" }}>
          <View accessibilityLabel="Aba anónima" style={{ flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: PURPLE, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4 }}>
            <SymbolView name={glyph("eye.slash", "visibility_off")} size={14} tintColor="#ffffff" />
            <Text style={{ fontSize: 12, fontWeight: "700", color: "#ffffff" }}>Aba anónima</Text>
          </View>
        </View>
      ) : null}
      {open ? <Switcher /> : null}
    </>
  );
}

/** The grid of open abas: a card for each, a plus for a new one, and the way to close one or all. */
function Switcher() {
  const { tabs, activeId } = useAbas();
  const c = useSurface();
  const dark = useAppColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const blue = dark ? "#74b0ff" : "#1d6fe0";
  const [asking, setAsking] = useState(false);
  const card = (width - space.margin * 2 - GAP * (COLUMNS - 1)) / COLUMNS;

  const count = tabs.length;
  const anonymousCount = tabs.filter((t) => t.anonymous).length;

  return (
    <Modal visible animationType="fade" statusBarTranslucent onRequestClose={closeSwitcher}>
      <View style={{ flex: 1, backgroundColor: c.page }}>
        <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", paddingTop: insets.top + space.inset, paddingHorizontal: space.margin, paddingBottom: space.item }}>
          <View>
            <Text accessibilityRole="header" style={{ fontSize: 28, fontWeight: "700", letterSpacing: -0.4, color: c.text }}>Abas</Text>
            <Text style={{ fontSize: 14, color: c.muted, marginTop: 2 }}>
              {count} {count === 1 ? "aberta" : "abertas"}
              {anonymousCount ? ` · ${anonymousCount} ${anonymousCount === 1 ? "anónima" : "anónimas"}` : ""}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              tick();
              closeAll();
            }}
            hitSlop={10}
            style={{ minHeight: 44, justifyContent: "center" }}
          >
            <Text style={{ fontSize: 16, fontWeight: "600", color: "#d64545" }}>Fechar todas</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={{ flexDirection: "row", flexWrap: "wrap", gap: GAP, paddingHorizontal: space.margin, paddingTop: space.item, paddingBottom: insets.bottom + 120 }}>
          {tabs.map((aba) => (
            <AbaCard key={aba.id} aba={aba} width={card} active={aba.id === activeId} blue={blue} />
          ))}
        </ScrollView>

        <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: insets.bottom + space.inset, paddingHorizontal: space.margin }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: dark ? "#242426" : "#ffffff", borderRadius: 36, padding: 8, shadowColor: "#000000", shadowOpacity: dark ? 0.5 : 0.16, shadowRadius: 18, shadowOffset: { width: 0, height: 6 }, elevation: 12 }}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                tick();
                setAsking(true);
              }}
              style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 52, paddingHorizontal: space.inset, borderRadius: 26 }}
            >
              <SymbolView name={glyph("eye.slash", "visibility_off")} size={22} tintColor={PURPLE} />
              <Text style={{ fontSize: 15, fontWeight: "600", color: c.text }}>Anónima</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Nova aba"
              onPress={() => {
                tick();
                void newAba(false);
              }}
              style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: blue, alignItems: "center", justifyContent: "center" }}
            >
              <SymbolView name={glyph("plus", "add")} size={28} tintColor={dark ? "#0d0d0d" : "#ffffff"} />
            </Pressable>
            <Pressable accessibilityRole="button" onPress={closeSwitcher} style={{ minHeight: 52, paddingHorizontal: space.inset, justifyContent: "center", borderRadius: 26 }}>
              <Text style={{ fontSize: 15, fontWeight: "700", color: blue }}>Concluído</Text>
            </Pressable>
          </View>
        </View>

        {asking ? (
          <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "#000000aa", justifyContent: "flex-end", padding: space.margin, paddingBottom: insets.bottom + space.margin }}>
            <View style={{ backgroundColor: c.card, borderRadius: 26, padding: space.margin, gap: space.inset }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: space.item }}>
                <SymbolView name={glyph("eye.slash", "visibility_off")} size={28} tintColor={PURPLE} />
                <Text accessibilityRole="header" style={{ fontSize: 22, fontWeight: "700", color: c.text }}>Nova aba anónima</Text>
              </View>
              <Text style={{ fontSize: 15, color: c.text }}>O que publicares ou comentares aqui aparece como “Anónimo” para as outras pessoas.</Text>
              <Text style={{ fontSize: 15, color: c.text }}>Esta aba não fica guardada: quando a fechares, ou o Starbook fechar, tudo o que era dela é apagado.</Text>
              <Text style={{ fontSize: 15, color: c.muted }}>Não é anonimato total. O Starbook continua a saber que a tua conta faz os pedidos, e a operadora vê que estás na internet. Fotografias mostram sempre quem as publicou, por isso não se publicam numa aba anónima.</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  tick();
                  setAsking(false);
                  void newAba(true);
                }}
                style={{ minHeight: 54, borderRadius: 27, backgroundColor: PURPLE, alignItems: "center", justifyContent: "center", marginTop: space.stack }}
              >
                <Text style={{ fontSize: 16, fontWeight: "700", color: "#ffffff" }}>Abrir aba anónima</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => setAsking(false)} style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ fontSize: 16, fontWeight: "600", color: c.muted }}>Cancelar</Text>
              </Pressable>
            </View>
          </Animated.View>
        ) : null}
      </View>
    </Modal>
  );
}

/** One open aba: its name, the picture of its last screen, and a button that closes it. */
function AbaCard({ aba, width, active, blue }: { aba: Aba; width: number; active: boolean; blue: string }) {
  const c = useSurface();
  const dark = useAppColorScheme() === "dark";
  return (
    <Animated.View entering={ZoomIn.duration(220)} exiting={ZoomOut.duration(180)} layout={LinearTransition.duration(220)} style={{ width }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${aba.anonymous ? "Aba anónima: " : "Aba: "}${aba.title}${active ? ", aberta agora" : ""}`}
        onPress={() => {
          tick();
          void switchTo(aba.id);
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6, paddingLeft: 4 }}>
          <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 6 }}>
            {aba.anonymous ? <SymbolView name={glyph("eye.slash", "visibility_off")} size={14} tintColor={PURPLE} /> : null}
            <Text numberOfLines={1} style={{ flex: 1, fontSize: 14, fontWeight: "600", color: c.text }}>{aba.title}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Fechar a aba ${aba.title}`}
            onPress={() => {
              tick();
              closeAba(aba.id);
            }}
            hitSlop={10}
            style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c.search, alignItems: "center", justifyContent: "center" }}
          >
            <SymbolView name={glyph("xmark", "close")} size={14} tintColor={c.text} />
          </Pressable>
        </View>
        <View style={{ width, aspectRatio: 0.62, borderRadius: 18, overflow: "hidden", backgroundColor: aba.anonymous ? (dark ? "#1d1c2e" : "#e6e5f7") : c.card, borderWidth: active ? 3 : 0, borderColor: aba.anonymous ? PURPLE : blue, alignItems: "center", justifyContent: "center" }}>
          {aba.preview ? (
            <Image source={{ uri: aba.preview }} contentFit="cover" contentPosition="top" style={{ width: "100%", height: "100%" }} />
          ) : (
            <SymbolView name={aba.anonymous ? glyph("eye.slash", "visibility_off") : glyph("house", "home")} size={34} tintColor={c.muted} />
          )}
        </View>
      </Pressable>
    </Animated.View>
  );
}
