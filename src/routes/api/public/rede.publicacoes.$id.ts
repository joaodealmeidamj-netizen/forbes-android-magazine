import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiHandlers } from "@/lib/api-route";
import { admin, authorsOf, loose, POSTS_BUCKET } from "@/lib/rede.server";

export const Route = createFileRoute("/api/public/rede/publicacoes/$id")({
  server: {
    handlers: apiHandlers(
      apiDelete({
        name: "deletePost",
        summary: "Deletes one of the caller's posts, its picture included.",
        input: z.object({ id: z.uuid() }),
        output: z.object({ id: z.uuid() }),
        handler: async ({ input, supabase, userId }) => {
          // Only the server can tell whose post it is.
          const owner = (await authorsOf("publicacoes", [input.id])).get(input.id);
          if (owner !== userId) throw apiError(404, "Publicação não encontrada");
          const { data: row, error } = await loose(supabase).from("publicacoes").select("imagem_caminho").eq("id", input.id).maybeSingle();
          if (error) throw error;
          if (!row) throw apiError(404, "Publicação não encontrada");
          const image = (row as { imagem_caminho: string | null }).imagem_caminho;
          if (image) {
            const removed = await supabase.storage.from(POSTS_BUCKET).remove([image]);
            if (removed.error) throw removed.error;
          }
          // Ownership was checked above, so the delete does not depend on the database reading who wrote the post.
          const gone = await (await admin()).from("publicacoes").delete().eq("id", input.id);
          if (gone.error) throw gone.error;
          return { id: input.id };
        },
      }),
    ),
  },
});
