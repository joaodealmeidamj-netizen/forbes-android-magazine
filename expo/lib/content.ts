import type { ImageSource } from "expo-image";

export type Section = "Negócios" | "Dinheiro" | "Tecnologia";
export const sections: Section[] = ["Negócios", "Dinheiro", "Tecnologia"];

export type Story = {
  id: string;
  section: Section;
  title: string;
  deck: string;
  author: string;
  /** Minutes before now the story was published. */
  minutesAgo: number;
  readMinutes: number;
  image: ImageSource | number;
  body: string[];
};

export const stories: Story[] = [];

export function findStory(id: string | undefined): Story | undefined {
  return stories.find((s) => s.id === id);
}

/** "há 48 min", "há 3 h", "ontem", "há 2 dias". */
export function timeAgo(minutes: number): string {
  if (minutes < 60) return `há ${minutes} min`;
  if (minutes < 60 * 24) return `há ${Math.floor(minutes / 60)} h`;
  const days = Math.floor(minutes / (60 * 24));
  return days === 1 ? "ontem" : `há ${days} dias`;
}

export type RankingEntry = { name: string; detail: string; value: string };
export type Ranking = { id: string; short: string; title: string; note: string; entries: RankingEntry[] };

export const rankings: Ranking[] = [];

// Home screen example data: no file access or news backend yet. Replace with real values when they exist.
export const homeFolders = [
  { id: "documentos", name: "Documentos", count: "12 ficheiros" },
  { id: "fotografias", name: "Fotografias", count: "48 imagens" },
  { id: "videos", name: "Vídeos", count: "8 vídeos" },
  { id: "musica", name: "Música", count: "24 músicas" },
] as const;

export const homeRecents = [
  { id: "relatorio", name: "Relatório.pdf", detail: "PDF · Documento", kind: "pdf" },
  { id: "fotografia", name: "Fotografia.jpg", detail: "Imagem", kind: "fotografias" },
  { id: "cancao", name: "Canção.mp3", detail: "Música", kind: "musica" },
] as const;

export const homeHighlight = {
  kicker: "Angola · Destaque",
  title: "Angola e as novas oportunidades no mundo da tecnologia",
  readMinutes: 5,
};
