import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/rede/publicacoes/$id/denuncia")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "reportPost",
        summary: "Reports a post. Nobody reads reports through the app.",
        input: z.object({ id: z.uuid(), reason: z.string().trim().max(300).default("") }),
        output: z.object({ ok: z.boolean() }),
        handler: async ({ input, supabase }) => {
          const { error } = await supabase.from("denuncias").insert({ publicacao_id: input.id, motivo: input.reason });
          // Reported before: the answer is the same.
          if (error && (error as { code?: string }).code !== "23505") throw error;
          return { ok: true };
        },
      }),
    ),
  },
});
