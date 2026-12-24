import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { Comment, iso, shownAuthor } from "@/lib/api-schemas/rede";
import { authorNames, writersOf } from "@/lib/rede.server";

const COLUMNS = "id, publicacao_id, texto, melhor_resposta, criado_em, anonimo";
type Row = { id: string; publicacao_id: string; texto: string; melhor_resposta: boolean; criado_em: string; anonimo: boolean };

const toComment = (row: Row, writer: string | undefined, authors: Map<string, string>, userId: string) => ({
  id: row.id,
  postId: row.publicacao_id,
  text: row.texto,
  best: row.melhor_resposta,
  createdAt: iso(row.criado_em),
  author: shownAuthor(row.anonimo, writer, authors.get(writer ?? "")),
  mine: writer === userId,
});

export const Route = createFileRoute("/api/public/rede/publicacoes/$id/comentarios")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listComments",
        summary: "The comments of one post: the chosen best answer first, then oldest to newest.",
        input: z.object({ id: z.uuid() }),
        output: z.object({ comments: z.array(Comment) }),
        handler: async ({ input, supabase, userId }) => {
          const { data, error } = await supabase
            .from("comentarios")
            .select(COLUMNS)
            .eq("publicacao_id", input.id)
            .order("melhor_resposta", { ascending: false })
            .order("criado_em", { ascending: true })
            .limit(500);
          if (error) throw error;
          const writers = await writersOf("comentarios", data.map((r) => r.id));
          const authors = await authorNames([...new Set(writers.values())]);
          return { comments: data.map((row) => toComment(row, writers.get(row.id), authors, userId)) };
        },
      }),
      apiPost({
        name: "addComment",
        summary: "Comments on a post (answers, when the post is a question).",
        input: z.object({ id: z.uuid(), text: z.string().trim().min(1).max(2000) }),
        output: Comment,
        handler: async ({ input, supabase, userId }) => {
          const { data, error } = await supabase.from("comentarios").insert({ publicacao_id: input.id, texto: input.text }).select(COLUMNS).single();
          if (error) throw error;
          const authors = await authorNames([userId]);
          return toComment(data, userId, authors, userId);
        },
      }),
    ),
  },
});
