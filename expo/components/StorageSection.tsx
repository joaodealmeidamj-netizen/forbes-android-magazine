import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { FolderArt } from "@/components/FileArt";
import { Loading } from "@/components/Loading";
import { type Glyph, glyph, useSurface } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { gigabytes, useStoragePlaces, useStorageAccess } from "@/lib/storage";
import { space } from "@/lib/theme";

const BLUE = "#1d6fe0";

const look: Record<string, { color: string; symbol: Glyph }> = {
  internal: { color: "#5b8def", symbol: glyph("internaldrive.fill", "storage") },
  card: { color: "#8b93a1", symbol: glyph("sdcard.fill", "sd_card") },
  downloads: { color: "#1a9e6e", symbol: glyph("arrow.down", "download") },
  documents: { color: "#2f86de", symbol: glyph("doc.text.fill", "description") },
  images: { color: "#f0a020", symbol: glyph("photo.fill", "image") },
  camera: { color: "#d9622b", symbol: glyph("camera.fill", "photo_camera") },
  music: { color: "#8275e0", symbol: glyph("music.note", "music_note") },
  videos: { color: "#e5484d", symbol: glyph("video.fill", "videocam") },
  bluetooth: { color: "#3b82c4", symbol: glyph("dot.radiowaves.left.and.right", "bluetooth") },
};

/** On Android, the real storage of the phone: permission first, then its volumes and standard folders. */
export function StorageSection() {
  const c = useSurface();
  const { access, request } = useStorageAccess();
  const places = useStoragePlaces(access === "granted");

  if (access === "unavailable" || access === "unknown") return null;

  const heading = { fontSize: 17, fontWeight: "600", color: c.text, marginTop: space.margin, marginBottom: space.stack } as const;
  const line = { height: 1, backgroundColor: c.search, marginTop: space.stack } as const;

  if (access === "denied") {
    return (
      <>
        <Text style={heading}>Armazenamento</Text>
        <View style={{ backgroundColor: c.page, borderRadius: 22, padding: space.inset, gap: space.stack }}>
          <Text style={{ fontSize: 17, fontWeight: "700", color: c.text }}>Acesso a todos os ficheiros</Text>
          <Text style={{ fontSize: 15, color: c.muted }}>
            Para mostrar as pastas e os ficheiros reais do telefone, o Starbook precisa desta permissão. Vais ser levado às definições do Android.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              tick();
              request();
            }}
            style={{ backgroundColor: BLUE, borderRadius: 16, minHeight: 50, alignItems: "center", justifyContent: "center" }}
          >
            <Text style={{ fontSize: 16, fontWeight: "700", color: "#ffffff" }}>Permitir acesso</Text>
          </Pressable>
        </View>
        <View style={{ ...line, marginTop: space.margin }} />
      </>
    );
  }

  const rows = [
    ...(places?.roots ?? []).map((r) => ({
      key: `root-${r.id}`,
      name: r.name,
      path: r.path,
      look: r.primary ? look.internal : look.card,
      subtitle: r.total > 0 ? `${gigabytes(r.free)} livres de ${gigabytes(r.total)}` : undefined,
    })),
    ...(places?.locations ?? []).map((l) => ({ key: `loc-${l.id}`, name: l.name, path: l.path, look: look[l.id] ?? look.internal, subtitle: undefined })),
  ];

  return (
    <>
      <Text style={heading}>Armazenamento</Text>
      {places === null ? <Loading compact size="small" label="A ler o armazenamento…" /> : rows.length === 0 ? (
        <Text style={{ fontSize: 15, color: c.muted }}>Não foi possível ler o armazenamento do telefone.</Text>
      ) : (
        rows.map((row) => (
          <Pressable
            key={row.key}
            accessibilityRole="button"
            accessibilityLabel={row.name}
            onPress={() => {
              tick();
              router.push({ pathname: "/explorar", params: { path: row.path, title: row.name } });
            }}
            style={{ flexDirection: "row", alignItems: "center", gap: space.inset, minHeight: 60 }}
          >
            <FolderArt color={row.look.color} symbol={row.look.symbol} size={52} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 17, fontWeight: "500", color: c.text }}>{row.name}</Text>
              {row.subtitle ? <Text style={{ fontSize: 13, color: c.muted, marginTop: 2 }}>{row.subtitle}</Text> : null}
            </View>
          </Pressable>
        ))
      )}
      {places === null
        ? null
        : [
            { key: "limpeza", name: "Limpeza", subtitle: "Ficheiros grandes, repetidos e antigos", route: "/limpeza", color: "#1a9e6e", symbol: glyph("sparkles", "auto_fix_high") },
            { key: "lixo", name: "Caixote do lixo", subtitle: "O que eliminas fica 30 dias", route: "/lixo", color: "#8b93a1", symbol: glyph("trash.fill", "delete") },
          ].map((row) => (
            <Pressable
              key={row.key}
              accessibilityRole="button"
              accessibilityLabel={row.name}
              onPress={() => {
                tick();
                router.push(row.route as "/limpeza");
              }}
              style={{ flexDirection: "row", alignItems: "center", gap: space.inset, minHeight: 60 }}
            >
              <FolderArt color={row.color} symbol={row.symbol} size={52} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 17, fontWeight: "500", color: c.text }}>{row.name}</Text>
                <Text style={{ fontSize: 13, color: c.muted, marginTop: 2 }}>{row.subtitle}</Text>
              </View>
            </Pressable>
          ))}
      <View style={line} />
    </>
  );
}
