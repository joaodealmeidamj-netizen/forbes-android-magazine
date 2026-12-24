import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { admin, authorsOf } from "@/lib/rede.server";

export const Route = createFileRoute("/api/public/rede/comentarios/$id")({
  server: {
    handlers: apiHandlers(
      apiDelete({
        name: "deleteComment",
        summary: "Deletes one of the caller's comments.",
        input: z.object({ id: z.uuid() }),
        output: z.object({ id: z.uuid() }),
        handler: async ({ input, userId }) => {
          // Only the server can tell whose comment it is.
          if ((await authorsOf("comentarios", [input.id])).get(input.id) !== userId) throw apiError(404, "Comentário não encontrado");
          const { data, error } = await (await admin()).from("comentarios").delete().eq("id", input.id).select("id");
          if (error) throw error;
          if (data.length === 0) throw apiError(404, "Comentário não encontrado");
          return { id: input.id };
        },
      }),
      apiPost({
        name: "markBestAnswer",
        summary: "The author of a question marks one comment as the right answer.",
        input: z.object({ id: z.uuid() }),
        output: z.object({ id: z.uuid() }),
        handler: async ({ input, supabase }) => {
          const { error } = await supabase.rpc("marcar_melhor_resposta", { comentario: input.id });
          if (error) throw error;
          return { id: input.id };
        },
      }),
    ),
  },
});
