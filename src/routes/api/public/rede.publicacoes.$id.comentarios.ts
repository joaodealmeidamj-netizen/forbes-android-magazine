import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { Comment, iso } from "@/lib/api-schemas/rede";
import { authorOf, authorsOf, blockedBy, displayNames, isHidden, loose } from "@/lib/rede.server";

const COLUMNS = "id, publicacao_id, texto, melhor_resposta, criado_em, anonimo";
type Row = { id: string; publicacao_id: string; texto: string; melhor_resposta: boolean; criado_em: string; anonimo: boolean };

/** Comments as the phone shows them: the name each person chose, or "Anónimo"; the ones by blocked people are left out. */
async function toComments(rows: Row[], userId: string) {
  if (rows.length === 0) return [];
  const [owners, blocked] = await Promise.all([authorsOf("comentarios", rows.map((r) => r.id)), blockedBy(userId)]);
  const shown = rows.filter((r) => !isHidden(owners.get(r.id), userId, blocked));
  const named = [...new Set(shown.filter((r) => !r.anonimo).map((r) => owners.get(r.id)).filter((id): id is string => !!id))];
  const names = await displayNames(named);
  return shown.map((row) => {
    const owner = owners.get(row.id);
    return {
      id: row.id,
      postId: row.publicacao_id,
      text: row.texto,
      best: row.melhor_resposta,
      createdAt: iso(row.criado_em),
      author: authorOf("comment", row.id, row.anonimo, owner ? names.get(owner) : undefined),
      mine: owner === userId,
      anonymous: row.anonimo,
    };
  });
}

export const Route = createFileRoute("/api/public/rede/publicacoes/$id/comentarios")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listComments",
        summary: "The comments of one post: the chosen best answer first, then oldest to newest. Comments by people the caller blocked are left out.",
        input: z.object({ id: z.uuid() }),
        output: z.object({ comments: z.array(Comment) }),
        handler: async ({ input, supabase, userId }) => {
          const { data, error } = await loose(supabase)
            .from("comentarios")
            .select(COLUMNS)
            .eq("publicacao_id", input.id)
            .order("melhor_resposta", { ascending: false })
            .order("criado_em", { ascending: true })
            .limit(500);
          if (error) throw error;
          return { comments: await toComments((data ?? []) as Row[], userId) };
        },
      }),
      apiPost({
        name: "addComment",
        summary: "Comments on a post (answers, when the post is a question). `anonymous` hides the name from everyone, on articles and questions only; the server still knows who commented.",
        input: z.object({ id: z.uuid(), text: z.string().trim().min(1).max(2000), anonymous: z.boolean().default(false) }),
        output: Comment,
        handler: async ({ input, supabase, userId }) => {
          if (input.anonymous) {
            const { data: post, error: postError } = await loose(supabase).from("publicacoes").select("tipo").eq("id", input.id).maybeSingle();
            if (postError) throw postError;
            if (!post) throw apiError(404, "Publicação não encontrada");
            if ((post as { tipo: string }).tipo === "foto") throw apiError(400, "Só podes comentar como anónimo num artigo ou numa pergunta.");
          }
          const { data, error } = await loose(supabase).from("comentarios").insert({ publicacao_id: input.id, texto: input.text, anonimo: input.anonymous }).select(COLUMNS).single();
          if (error) throw error;
          const [comment] = await toComments([data as Row], userId);
          if (!comment) throw apiError(500, "Não foi possível comentar.");
          return comment;
        },
      }),
    ),
  },
});
