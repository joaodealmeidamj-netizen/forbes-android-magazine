import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiHandlers } from "@/lib/api-route";
import { POSTS_BUCKET, writersOf } from "@/lib/rede.server";

export const Route = createFileRoute("/api/public/rede/publicacoes/$id")({
  server: {
    handlers: apiHandlers(
      apiDelete({
        name: "deletePost",
        summary: "Deletes one of the caller's posts, its picture included.",
        input: z.object({ id: z.uuid() }),
        output: z.object({ id: z.uuid() }),
        handler: async ({ input, supabase, userId }) => {
          const { data: row, error } = await supabase.from("publicacoes").select("imagem_caminho").eq("id", input.id).maybeSingle();
          if (error) throw error;
          const writer = (await writersOf("publicacoes", [input.id])).get(input.id);
          if (!row || writer !== userId) throw apiError(404, "Publicação não encontrada");
          if (row.imagem_caminho) {
            const removed = await supabase.storage.from(POSTS_BUCKET).remove([row.imagem_caminho]);
            if (removed.error) throw removed.error;
          }
          // Row-level security lets this delete only the caller's own post.
          const gone = await supabase.from("publicacoes").delete().eq("id", input.id).select("id");
          if (gone.error) throw gone.error;
          if (gone.data.length === 0) throw apiError(404, "Publicação não encontrada");
          return { id: input.id };
        },
      }),
    ),
  },
});
