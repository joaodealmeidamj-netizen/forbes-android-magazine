import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { admin, authorsOf } from "@/lib/rede.server";

export const Route = createFileRoute("/api/public/rede/comentarios/$id/denuncia")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "reportComment",
        summary: "Reports a comment. The server keeps who reported and who wrote it, to deal with abuse; nobody else sees either.",
        input: z.object({ id: z.uuid(), reason: z.string().trim().max(300).default("") }),
        output: z.object({ ok: z.boolean() }),
        handler: async ({ input, userId }) => {
          if (!(await authorsOf("comentarios", [input.id])).has(input.id)) throw apiError(404, "Comentário não encontrado");
          const { error } = await (await admin()).from("denuncias").insert({ comentario_id: input.id, utilizador: userId, motivo: input.reason });
          // Reported before: the answer is the same.
          if (error && (error as { code?: string }).code !== "23505") throw error;
          return { ok: true };
        },
      }),
    ),
  },
});
