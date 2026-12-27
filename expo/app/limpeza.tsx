import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useMemo, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FileSkeleton } from "@/components/FileSkeleton";
import { Loading } from "@/components/Loading";
import { shortDate } from "@/lib/device";
import { lookOf, openEntry } from "@/lib/fileLook";
import { glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { showPanel } from "@/lib/panel";
import { analyzeStorage, bytesText, friendly, type StorageEntry, type StorageReport } from "@/lib/storage";
import { space } from "@/lib/theme";
import Animated from "react-native-reanimated";

import { rowFx } from "@/lib/rowFx";
import { withFx } from "@/lib/actionFx";
import { moveToTrash, TRASH_DAYS } from "@/lib/trash";

const BLUE = "#1d6fe0";

const icons = {
  back: glyph("chevron.left", "arrow_back"),
  checked: glyph("checkmark.circle.fill", "check_circle"),
  unchecked: glyph("circle", "radio_button_unchecked"),
  trash: glyph("trash", "delete"),
  clean: glyph("sparkles", "auto_fix_high"),
  warning: glyph("exclamationmark.triangle", "warning"),
};

type Tab = "large" | "duplicates" | "old";
type Row = { kind: "header"; key: string; text: string } | { kind: "file"; key: string; entry: StorageEntry; original?: boolean };

const parentName = (path: string) => {
  const parent = path.slice(0, path.lastIndexOf("/"));
  return parent.slice(parent.lastIndexOf("/") + 1) || "Armazenamento interno";
};

/** Frees space: large files, old files and identical copies. Everything chosen goes to the trash first, so it can be put back. */
export default function LimpezaScreen() {
  const c = useSurface();
  const insets = useSafeAreaInsets();
  const [report, setReport] = useState<StorageReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("duplicates");
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let current = true;
    analyzeStorage()
      .then((r) => {
        if (!current) return;
        setReport(r);
        // Identical copies: keep the oldest of each group, the others are ready to go.
        setSelected(r.duplicates.flatMap((group) => group.slice(1).map((e) => e.path)));
        setTab(r.duplicates.length > 0 ? "duplicates" : r.large.length > 0 ? "large" : "old");
      })
      .catch((e) => current && setError(friendly(e)));
    return () => {
      current = false;
    };
  }, []);

  const byPath = useMemo(() => {
    const map = new Map<string, StorageEntry>();
    if (report) [...report.large, ...report.old, ...report.duplicates.flat()].forEach((e) => map.set(e.path, e));
    return map;
  }, [report]);

  const rows: Row[] = useMemo(() => {
    if (!report) return [];
    if (tab === "duplicates") {
      return report.duplicates.flatMap((group, g) => [
        { kind: "header", key: `h${g}`, text: `${group.length} cópias iguais · ${bytesText(group[0].size)} cada` } as Row,
        ...group.map((entry, i) => ({ kind: "file", key: entry.path, entry, original: i === 0 }) as Row),
      ]);
    }
    return (tab === "large" ? report.large : report.old).map((entry) => ({ kind: "file", key: entry.path, entry }) as Row);
  }, [report, tab]);

  const chosen = selected.map((p) => byPath.get(p)).filter((e): e is StorageEntry => Boolean(e));
  const chosenSize = chosen.reduce((sum, e) => sum + e.size, 0);

  const toggle = (path: string) => setSelected((now) => (now.includes(path) ? now.filter((p) => p !== path) : [...now, path]));

  const clean = async () => {
    setBusy(true);
    try {
      const moved = await withFx("delete", chosen[0]?.name ?? "", chosen.length, () => moveToTrash(chosen.map((e) => ({ path: e.path, name: e.name, isDirectory: false, size: e.size }))));
      const gone = new Set(chosen.map((e) => e.path));
      setReport((r) =>
        r && {
          ...r,
          large: r.large.filter((e) => !gone.has(e.path)),
          old: r.old.filter((e) => !gone.has(e.path)),
          duplicates: r.duplicates.map((g) => g.filter((e) => !gone.has(e.path))).filter((g) => g.length > 1),
        },
      );
      setSelected([]);
      showPanel({
        icon: icons.clean,
        title: "Espaço libertado",
        text: `${moved} ${moved === 1 ? "ficheiro foi" : "ficheiros foram"} para o caixote do lixo (${bytesText(chosenSize)}). Podes restaurá-los durante ${TRASH_DAYS} dias.`,
      });
    } catch (e) {
      showPanel({ icon: icons.warning, title: "Não foi possível concluir", text: friendly(e) });
    }
    setBusy(false);
  };

  const round = { width: 46, height: 46, borderRadius: 23, backgroundColor: c.search, alignItems: "center", justifyContent: "center" } as const;
  const tabs: { id: Tab; label: string; count: number }[] = report
    ? [
        { id: "duplicates", label: "Repetidos", count: report.duplicates.length },
        { id: "large", label: "Grandes", count: report.large.length },
        { id: "old", label: "Antigos", count: report.old.length },
      ]
    : [];

  return (
    <View style={{ flex: 1, backgroundColor: c.card }}>
      <FlatList
        data={rows}
        keyExtractor={(r) => r.key}
        contentContainerStyle={{ paddingTop: insets.top + space.stack, paddingBottom: insets.bottom + 120, paddingHorizontal: space.margin }}
        ListHeaderComponent={
          <View style={{ marginBottom: space.stack }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Voltar" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} style={round}>
              <SymbolView name={icons.back} size={24} tintColor={c.text} />
            </Pressable>
            <Text accessibilityRole="header" style={{ fontSize: 30, fontWeight: "700", color: c.text, marginTop: space.stack }}>
              Limpeza
            </Text>
            <Text style={{ fontSize: 14, color: c.muted, marginTop: 4 }}>
              {report ? `${report.scanned.toLocaleString("pt-PT")} ficheiros analisados. O que escolheres vai para o caixote do lixo.` : "Ficheiros grandes, repetidos e antigos."}
            </Text>
            {report ? (
              <View style={{ flexDirection: "row", gap: space.item, marginTop: space.inset }}>
                {tabs.map((t) => {
                  const on = tab === t.id;
                  return (
                    <Pressable
                      key={t.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      onPress={() => {
                        tick();
                        setTab(t.id);
                      }}
                      style={{ minHeight: 40, paddingHorizontal: 16, borderRadius: 20, justifyContent: "center", backgroundColor: on ? BLUE : c.search }}
                    >
                      <Text style={{ fontSize: 14, fontWeight: "600", color: on ? "#ffffff" : c.text }}>{`${t.label} (${t.count})`}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          error ? (
            <Text style={{ fontSize: 16, color: c.muted, textAlign: "center", paddingVertical: space.pause }}>{error}</Text>
          ) : report === null ? (
            <FileSkeleton count={8} label="A analisar o armazenamento. Pode demorar um pouco." />
          ) : (
            <Text style={{ fontSize: 16, color: c.muted, textAlign: "center", paddingVertical: space.pause }}>Nada para limpar aqui.</Text>
          )
        }
        renderItem={({ item }) => {
          if (item.kind === "header") {
            return <Text style={{ fontSize: 13, fontWeight: "700", color: c.muted, marginTop: space.inset, marginBottom: 4, textTransform: "uppercase" }}>{item.text}</Text>;
          }
          const { entry } = item;
          const look = lookOf(entry);
          const on = selected.includes(entry.path);
          return (
            <Animated.View {...rowFx}>
<Pressable
              accessibilityRole="button"
              accessibilityLabel={entry.name}
              accessibilityState={{ selected: on }}
              onPress={() => toggle(entry.path)}
              style={{ flexDirection: "row", alignItems: "center", gap: space.inset, minHeight: 64 }}
            >
              <Pressable accessibilityRole="button" accessibilityLabel={`Abrir ${entry.name}`} onPress={() => openEntry(entry)} hitSlop={6}>
                <View style={{ width: 46, height: 46, borderRadius: 12, backgroundColor: `${look.color}26`, alignItems: "center", justifyContent: "center" }}>
                  <SymbolView name={look.symbol} size={22} tintColor={look.color} />
                </View>
              </Pressable>
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: "500", color: c.text }}>
                  {entry.name}
                </Text>
                <Text numberOfLines={1} style={{ fontSize: 13, color: c.muted, marginTop: 2 }}>
                  {[bytesText(entry.size), parentName(entry.path), shortDate(entry.modified), item.original ? "Mais antigo" : null].filter(Boolean).join(" · ")}
                </Text>
              </View>
              <SymbolView name={on ? icons.checked : icons.unchecked} size={26} tintColor={on ? BLUE : c.muted} />
            </Pressable>
</Animated.View>
          );
        }}
      />

      {chosen.length > 0 ? (
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: c.page, paddingTop: space.item, paddingBottom: insets.bottom + space.item, paddingHorizontal: space.margin, flexDirection: "row", alignItems: "center", gap: space.item }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 15, fontWeight: "700", color: c.text }}>{`${chosen.length} ${chosen.length === 1 ? "ficheiro" : "ficheiros"}`}</Text>
            <Text style={{ fontSize: 13, color: c.muted }}>{`Liberta ${bytesText(chosenSize)}`}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => {
              tick();
              clean();
            }}
            style={{ backgroundColor: BLUE, borderRadius: 24, minHeight: 48, paddingHorizontal: space.margin, alignItems: "center", justifyContent: "center", opacity: busy ? 0.6 : 1 }}
          >
            <Text style={{ fontSize: 15, fontWeight: "700", color: "#ffffff" }}>{busy ? "A mover…" : "Mover para o caixote"}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
