import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, View, type GestureResponderEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FileSkeleton } from "@/components/FileSkeleton";
import { Loading } from "@/components/Loading";
import { shortDate } from "@/lib/device";
import { lookOf, openEntry } from "@/lib/fileLook";
import { glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { bytesText, friendly, type SearchKind, searchFiles, type StorageEntry, storageAvailable, useStorageAccess } from "@/lib/storage";
import { space } from "@/lib/theme";

/** Starbook's one search page: every search bar and button opens it. */
const filters = [
  { title: "Categoria", options: ["Todas", "Documentos", "Fotografias", "Vídeos", "Música"] },
  { title: "Data", options: ["Qualquer data", "Hoje", "Últimos 7 dias", "Últimos 30 dias"] },
  { title: "Ordenar por", options: ["Mais recentes", "Nome", "Tamanho"] },
];

const kinds: Record<string, SearchKind> = { Todas: "all", Documentos: "documents", Fotografias: "photos", "Vídeos": "videos", "Música": "audio" };

/** When the chosen date range starts, in milliseconds; 0 means any date. */
function sinceOf(choice?: string) {
  const day = 24 * 60 * 60 * 1000;
  if (choice === "Hoje") return new Date().setHours(0, 0, 0, 0);
  if (choice === "Últimos 7 dias") return Date.now() - 7 * day;
  if (choice === "Últimos 30 dias") return Date.now() - 30 * day;
  return 0;
}

const parentName = (path: string) => {
  const parent = path.slice(0, path.lastIndexOf("/"));
  return parent.slice(parent.lastIndexOf("/") + 1) || "Armazenamento interno";
};

const icons = {
  back: glyph("chevron.left", "arrow_back"),
  down: glyph("chevron.down", "arrow_drop_down"),
  clear: glyph("xmark", "close"),
};

export default function PesquisaScreen() {
  const insets = useSafeAreaInsets();
  const c = useSurface();
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const { access } = useStorageAccess();
  const [results, setResults] = useState<StorageEntry[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ filter: (typeof filters)[number]; x: number; y: number } | null>(null);

  // Searches every folder of the phone as you type, with the chosen category and date.
  useEffect(() => {
    const kind = kinds[chosen["Categoria"] ?? "Todas"] ?? "all";
    const since = sinceOf(chosen["Data"]);
    if (!storageAvailable || access !== "granted" || (query.trim() === "" && kind === "all" && since === 0)) {
      setResults(null);
      return;
    }
    let current = true;
    setSearching(true);
    const timer = setTimeout(() => {
      searchFiles(query, kind, since)
        .then((found) => {
          if (!current) return;
          setResults(found);
          setError(null);
        })
        .catch((e) => current && setError(friendly(e)))
        .finally(() => current && setSearching(false));
    }, 300);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query, chosen, access]);

  const order = chosen["Ordenar por"];
  const sorted = results
    ? [...results].sort((a, b) => (order === "Nome" ? a.name.localeCompare(b.name, "pt", { sensitivity: "base" }) : order === "Tamanho" ? b.size - a.size : b.modified - a.modified))
    : null;

  const open = (filter: (typeof filters)[number]) => (e: GestureResponderEvent) => {
    tick();
    const { pageX, pageY, locationX, locationY } = e.nativeEvent;
    setMenu({ filter, x: Math.max(space.inset, Math.min(pageX - locationX, 160)), y: pageY - locationY + 48 });
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.card, paddingTop: insets.top }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.item, paddingHorizontal: space.inset, borderBottomWidth: 1, borderBottomColor: c.search }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Voltar" hitSlop={12} onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}>
          <SymbolView name={icons.back} size={26} tintColor={c.text} />
        </Pressable>
        <TextInput
          autoFocus
          value={query}
          onChangeText={setQuery}
          placeholder="Pesquisa"
          placeholderTextColor={c.muted}
          accessibilityLabel="Pesquisa"
          returnKeyType="search"
          autoCorrect={false}
          style={{ flex: 1, minHeight: 64, fontSize: 18, color: c.text }}
        />
        {query ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Limpar pesquisa" hitSlop={12} onPress={() => setQuery("")}>
            <SymbolView name={icons.clear} size={22} tintColor={c.muted} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + space.group }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.stack, padding: space.inset }}>
          {filters.map((f) => (
            <Pressable
              key={f.title}
              accessibilityRole="button"
              accessibilityLabel={f.title}
              onPress={open(f)}
              style={{ borderWidth: 1, borderColor: c.muted, borderRadius: 12, paddingHorizontal: space.inset, minHeight: 44, justifyContent: "center" }}
            >
              <View pointerEvents="none" style={{ flexDirection: "row", alignItems: "center", gap: space.stack }}>
                <Text style={{ fontSize: 15, fontWeight: "500", color: c.text }}>{chosen[f.title] ?? f.title}</Text>
                <SymbolView name={icons.down} size={18} tintColor={c.text} />
              </View>
            </Pressable>
          ))}
        </View>

        <View style={{ paddingHorizontal: space.margin }}>
          {storageAvailable && access === "denied" ? (
            <Text style={{ fontSize: 15, color: c.muted }}>Para pesquisar nos ficheiros do telefone, dá acesso aos ficheiros na página Ficheiros.</Text>
          ) : sorted ? (
            searching && sorted.length === 0 ? (
              <FileSkeleton count={6} label="A pesquisar…" />
            ) : error ? (
              <Text style={{ fontSize: 15, color: c.muted }}>{error}</Text>
            ) : sorted.length === 0 ? (
              <Text style={{ fontSize: 15, color: c.muted }}>Nenhum ficheiro encontrado{query.trim() ? ` para “${query.trim()}”` : ""}.</Text>
            ) : (
              <>
                <Text style={{ fontSize: 13, color: c.muted, marginBottom: space.item }}>{`${sorted.length}${sorted.length >= 300 ? "+" : ""} resultados`}</Text>
                {sorted.map((entry) => {
                  const look = lookOf(entry);
                  return (
                    <Pressable
                      key={entry.path}
                      accessibilityRole="button"
                      accessibilityLabel={entry.name}
                      onPress={() => {
                        tick();
                        openEntry(entry);
                      }}
                      style={{ flexDirection: "row", alignItems: "center", gap: space.inset, minHeight: 60 }}
                    >
                      <View style={{ width: 46, height: 46, borderRadius: 12, backgroundColor: `${look.color}26`, alignItems: "center", justifyContent: "center" }}>
                        <SymbolView name={look.symbol} size={22} tintColor={look.color} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: "500", color: c.text }}>
                          {entry.name}
                        </Text>
                        <Text numberOfLines={1} style={{ fontSize: 13, color: c.muted, marginTop: 2 }}>
                          {[parentName(entry.path), entry.isDirectory ? null : bytesText(entry.size), shortDate(entry.modified)].filter(Boolean).join(" · ")}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </>
            )
          ) : query.trim() ? (
            <Text style={{ fontSize: 15, color: c.muted }}>Nenhum ficheiro encontrado para “{query.trim()}”.</Text>
          ) : (
            <>
              <Text accessibilityRole="header" style={{ fontSize: 16, fontWeight: "600", color: c.text }}>Abertos recentemente</Text>
              <Text style={{ fontSize: 15, color: c.muted, marginTop: space.inset }}>Ainda sem ficheiros abertos</Text>
            </>
          )}
        </View>
      </ScrollView>

      <Modal visible={menu !== null} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setMenu(null)}>
        <Pressable accessibilityLabel="Fechar menu" onPress={() => setMenu(null)} style={{ flex: 1 }}>
          {menu && (
            <View style={{ position: "absolute", top: menu.y, left: menu.x, width: 220, backgroundColor: c.card, borderRadius: 16, borderWidth: 1, borderColor: c.search, paddingVertical: 8, elevation: 8 }}>
              {menu.filter.options.map((option) => (
                <Pressable
                  key={option}
                  accessibilityRole="button"
                  onPress={() => {
                    tick();
                    setChosen({ ...chosen, [menu.filter.title]: option });
                    setMenu(null);
                  }}
                  style={{ minHeight: 48, justifyContent: "center", paddingHorizontal: space.inset }}
                >
                  <Text style={{ fontSize: 16, color: c.text }}>{option}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </Pressable>
      </Modal>
    </View>
  );
}
