import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { Pressable, Text, View } from "react-native";

import { recentFiles, useDevice } from "@/lib/device";
import { glyph, useSurface } from "@/lib/folders";
import { space } from "@/lib/theme";

import { openFile } from "./openFile";

const symbols = {
  documentos: { icon: glyph("doc.text.fill", "description"), color: "#2f86de" },
  fotografias: { icon: glyph("photo.fill", "image"), color: "#f0a020" },
  videos: { icon: glyph("video.fill", "videocam"), color: "#e5484d" },
  musica: { icon: glyph("music.note", "music_note"), color: "#8275e0" },
} as const;

/** The newest files on the phone, from every folder. `empty` is shown when there are none. */
export function RecentFiles({ count = 5, empty = "Ainda sem ficheiros" }: { count?: number; empty?: string }) {
  const c = useSurface();
  const files = recentFiles(useDevice(), count);
  if (!files.length) return <Text style={{ fontSize: 15, color: c.muted, paddingVertical: space.inset }}>{empty}</Text>;
  return (
    <View>
      {files.map((file) => {
        const art = symbols[file.kind];
        return (
          <Pressable
            key={file.id}
            accessibilityRole="button"
            accessibilityLabel={file.name}
            onPress={() => openFile({ kind: file.kind, id: file.id.slice(file.kind.length + 1), name: file.name, uri: file.uri, subtitle: file.subtitle, mime: file.mime })}
            style={{ flexDirection: "row", alignItems: "center", gap: space.item, minHeight: 64 }}
          >
            {file.kind === "fotografias" || file.kind === "videos" ? (
              <Image source={{ uri: file.uri }} contentFit="cover" style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: c.search }} />
            ) : (
              <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: art.color + "22", alignItems: "center", justifyContent: "center" }}>
                <SymbolView name={art.icon} size={24} tintColor={art.color} />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: "500", color: c.text }}>{file.name}</Text>
              <Text numberOfLines={1} style={{ fontSize: 13, color: c.muted, marginTop: 2 }}>{file.subtitle}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
