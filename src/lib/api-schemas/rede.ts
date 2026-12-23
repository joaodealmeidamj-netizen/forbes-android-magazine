import { z } from "zod/v4";

// What the phone receives about the Omnia social feed. Rows are mapped to these shapes in rede.server.ts,
// so a column change never reaches an installed app.

export const PostType = z.enum(["photo", "article", "question"]);
export type PostType = z.infer<typeof PostType>;

export const Author = z.object({ id: z.uuid(), name: z.string() });

export const Post = z.object({
  id: z.uuid(),
  type: PostType,
  title: z.string().nullable(),
  text: z.string(),
  imageUrl: z.string().nullable(),
  community: z.object({ id: z.uuid(), name: z.string() }).nullable(),
  resolved: z.boolean(),
  stars: z.number(),
  comments: z.number(),
  createdAt: z.iso.datetime({ offset: true }),
  author: Author,
  starred: z.boolean(),
  saved: z.boolean(),
  mine: z.boolean(),
});

export const Comment = z.object({
  id: z.uuid(),
  postId: z.uuid(),
  text: z.string(),
  best: z.boolean(),
  createdAt: z.iso.datetime({ offset: true }),
  author: Author,
  mine: z.boolean(),
});

export const Community = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string(),
  members: z.number(),
  joined: z.boolean(),
});

export const CommunityName = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9-]{3,30}$/, "O nome tem de ter 3 a 30 letras minúsculas, números ou hífen.");

export const POST_COLUMNS =
  "id, autor, tipo, titulo, texto, imagem_caminho, comunidade_id, resolvida, estrelas_total, comentarios_total, criado_em";

export type PostRow = {
  id: string;
  autor: string;
  tipo: string;
  titulo: string | null;
  texto: string;
  imagem_caminho: string | null;
  comunidade_id: string | null;
  resolvida: boolean;
  estrelas_total: number;
  comentarios_total: number;
  criado_em: string;
};

/** Postgres writes "2026-01-01T10:00:00.123456+00:00"; the phone gets a plain ISO date. */
export const iso = (value: string) => new Date(value).toISOString();

export const TYPE_TO_DB = { photo: "foto", article: "artigo", question: "pergunta" } as const;
export const TYPE_FROM_DB = { foto: "photo", artigo: "article", pergunta: "question" } as const;
