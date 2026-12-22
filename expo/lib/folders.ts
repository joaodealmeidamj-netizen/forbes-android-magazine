import type { AndroidSymbol } from "expo-symbols";
import type { SFSymbol } from "sf-symbols-typescript";

import { useAppColorScheme, useThemeColors } from "./theme";

export type Glyph = { ios: SFSymbol; android: AndroidSymbol; web: AndroidSymbol };

export const glyph = (ios: SFSymbol, md: AndroidSymbol): Glyph => ({ ios, android: md, web: md });

/** Text and symbols drawn on a folder's own color. */
export const ON_FOLDER_COLOR = "#ffffff";

export type FolderId = "documentos" | "fotografias" | "videos" | "musica";

export type FolderFilter = { id: string; label: string; emptyTitle: string };

export type Folder = {
  id: FolderId;
  name: string;
  icon: Glyph;
  color: string;
  tint: string;
  /** What will show up in this folder, said once on its empty page. */
  hint: string;
  filters: FolderFilter[];
};

/** The four folders of the home page, each with its own page at /pasta/<id>. */
export const folders: Folder[] = [
  {
    id: "documentos",
    name: "Documentos",
    icon: glyph("doc.text", "description"),
    color: "#1d6fe0",
    tint: "#1d6fe01f",
    hint: "Os PDF, textos e folhas de cálculo que guardares aparecem aqui.",
    filters: [
      { id: "todos", label: "Todos", emptyTitle: "Ainda sem documentos" },
      { id: "pdf", label: "PDF", emptyTitle: "Ainda sem PDF" },
      { id: "texto", label: "Texto", emptyTitle: "Ainda sem documentos de texto" },
      { id: "folhas", label: "Folhas de cálculo", emptyTitle: "Ainda sem folhas de cálculo" },
      { id: "apresentacoes", label: "Apresentações", emptyTitle: "Ainda sem apresentações" },
    ],
  },
  {
    id: "fotografias",
    name: "Fotografias",
    icon: glyph("photo", "image"),
    color: "#d9622b",
    tint: "#d9622b1f",
    hint: "As fotografias e imagens que guardares aparecem aqui.",
    filters: [
      { id: "todas", label: "Todas", emptyTitle: "Ainda sem fotografias" },
      { id: "camara", label: "Câmara", emptyTitle: "Ainda sem fotografias da câmara" },
      { id: "capturas", label: "Capturas de ecrã", emptyTitle: "Ainda sem capturas de ecrã" },
      { id: "transferidas", label: "Transferidas", emptyTitle: "Ainda sem imagens transferidas" },
    ],
  },
  {
    id: "videos",
    name: "Vídeos",
    icon: glyph("video", "videocam"),
    color: "#17915a",
    tint: "#17915a1f",
    hint: "Os vídeos que gravares ou guardares aparecem aqui.",
    filters: [
      { id: "todos", label: "Todos", emptyTitle: "Ainda sem vídeos" },
      { id: "camara", label: "Câmara", emptyTitle: "Ainda sem vídeos da câmara" },
      { id: "gravacoes", label: "Gravações de ecrã", emptyTitle: "Ainda sem gravações de ecrã" },
      { id: "transferidos", label: "Transferidos", emptyTitle: "Ainda sem vídeos transferidos" },
    ],
  },
  {
    id: "musica",
    name: "Música",
    icon: glyph("music.note", "music_note"),
    color: "#7a4bd6",
    tint: "#7a4bd61f",
    hint: "As músicas e gravações de áudio que guardares aparecem aqui.",
    filters: [
      { id: "todas", label: "Tudo", emptyTitle: "Ainda sem áudio" },
      { id: "musica", label: "Música", emptyTitle: "Ainda sem música" },
      { id: "toques", label: "Toques", emptyTitle: "Ainda sem toques" },
      { id: "notificacoes", label: "Notificações", emptyTitle: "Ainda sem sons de notificação" },
      { id: "alarmes", label: "Alarmes", emptyTitle: "Ainda sem alarmes" },
      { id: "podcasts", label: "Podcasts", emptyTitle: "Ainda sem podcasts" },
      { id: "gravacoes", label: "Gravações", emptyTitle: "Ainda sem gravações" },
      { id: "outros", label: "Outros", emptyTitle: "Ainda sem outros áudios" },
    ],
  },
];

export function findFolder(id: string | undefined): Folder | undefined {
  return folders.find((f) => f.id === id);
}

/** The home page's surfaces: a soft grey page with white cards in light, the theme's own in dark. */
export function useSurface() {
  const dark = useAppColorScheme() === "dark";
  const colors = useThemeColors();
  return {
    page: dark ? colors.background : "#f5f6f8",
    card: dark ? colors.card : "#ffffff",
    search: dark ? colors.input : "#e9ebef",
    text: colors.foreground,
    muted: colors.mutedForeground,
  };
}
