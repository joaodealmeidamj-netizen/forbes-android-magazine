import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { admin, authorsOf } from "@/lib/rede.server";

export const Route = createFileRoute("/api/public/rede/comentarios/$id/bloquear")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "blockCommentAuthor",
        summary: "Blocks the person who wrote a comment, anonymous or not, without telling the phone who it is. Their posts and comments stop showing to the caller.",
        input: z.object({ id: z.uuid() }),
        output: z.object({ ok: z.boolean() }),
        handler: async ({ input, userId }) => {
          const owner = (await authorsOf("comentarios", [input.id])).get(input.id);
          if (!owner) throw apiError(404, "Comentário não encontrado");
          if (owner === userId) throw apiError(400, "Não podes bloquear-te a ti próprio.");
          const { error } = await (await admin()).from("bloqueios").upsert({ bloqueador: userId, bloqueado: owner }, { onConflict: "bloqueador,bloqueado", ignoreDuplicates: true });
          if (error) throw error;
          return { ok: true };
        },
      }),
    ),
  },
});
