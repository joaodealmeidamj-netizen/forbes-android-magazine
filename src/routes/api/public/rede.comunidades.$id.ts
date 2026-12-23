import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPut } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/rede/comunidades/$id")({
  server: {
    handlers: apiHandlers(
      apiPut({
        name: "setCommunityMembership",
        summary: "Joins or leaves a community, and answers its member count.",
        input: z.object({ id: z.uuid(), joined: z.boolean() }),
        output: z.object({ members: z.number(), joined: z.boolean() }),
        handler: async ({ input, supabase, userId }) => {
          if (input.joined) {
            const { error } = await supabase.from("membros_comunidade").insert({ comunidade_id: input.id });
            if (error && (error as { code?: string }).code !== "23505") throw error;
          } else {
            const { error } = await supabase.from("membros_comunidade").delete().eq("comunidade_id", input.id).eq("utilizador", userId);
            if (error) throw error;
          }
          const { data, error } = await supabase.from("comunidades").select("membros_total").eq("id", input.id).maybeSingle();
          if (error) throw error;
          if (!data) throw apiError(404, "Comunidade não encontrada");
          return { members: data.membros_total, joined: input.joined };
        },
      }),
    ),
  },
});
