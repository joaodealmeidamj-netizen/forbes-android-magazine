import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPut } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/rede/publicacoes/$id/estrela")({
  server: {
    handlers: apiHandlers(
      apiPut({
        name: "setPostStar",
        summary: "Gives or takes back the caller's star on a post, and answers the post's star count.",
        input: z.object({ id: z.uuid(), on: z.boolean() }),
        output: z.object({ stars: z.number(), starred: z.boolean() }),
        handler: async ({ input, supabase, userId }) => {
          if (input.on) {
            const { error } = await supabase.from("estrelas").insert({ publicacao_id: input.id });
            // Already starred: the answer is the same.
            if (error && (error as { code?: string }).code !== "23505") throw error;
          } else {
            const { error } = await supabase.from("estrelas").delete().eq("publicacao_id", input.id).eq("utilizador", userId);
            if (error) throw error;
          }
          const { data, error } = await supabase.from("publicacoes").select("estrelas_total").eq("id", input.id).maybeSingle();
          if (error) throw error;
          if (!data) throw apiError(404, "Publicação não encontrada");
          return { stars: data.estrelas_total, starred: input.on };
        },
      }),
    ),
  },
});
