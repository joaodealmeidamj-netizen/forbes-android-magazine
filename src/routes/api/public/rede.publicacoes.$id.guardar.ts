import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPut } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/rede/publicacoes/$id/guardar")({
  server: {
    handlers: apiHandlers(
      apiPut({
        name: "setPostSaved",
        summary: "Saves a post to the caller's list, or takes it out.",
        input: z.object({ id: z.uuid(), on: z.boolean() }),
        output: z.object({ saved: z.boolean() }),
        handler: async ({ input, supabase, userId }) => {
          if (input.on) {
            const { error } = await supabase.from("guardados").insert({ publicacao_id: input.id });
            if (error && (error as { code?: string }).code !== "23505") throw error;
          } else {
            const { error } = await supabase.from("guardados").delete().eq("publicacao_id", input.id).eq("utilizador", userId);
            if (error) throw error;
          }
          return { saved: input.on };
        },
      }),
    ),
  },
});
