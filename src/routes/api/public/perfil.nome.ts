import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPut } from "@/lib/api-route";
import { Profile, toProfile } from "@/lib/api-schemas/nuvem";

export const Route = createFileRoute("/api/public/perfil/nome")({
  server: {
    handlers: apiHandlers(
      apiPut({
        name: "setMyName",
        summary: "Changes the name shown on the caller's posts and comments. It is plain text: no phone numbers, which stay private.",
        input: z.object({ name: z.string().trim().min(2, "O nome tem de ter pelo menos 2 letras.").max(40, "O nome pode ter no máximo 40 letras.") }),
        output: Profile,
        handler: async ({ input, supabase, userId }) => {
          if (input.name.replace(/\D/g, "").length >= 6) throw apiError(400, "O nome não pode ter um número de telefone.");
          const { data, error } = await supabase.from("perfis").update({ nome: input.name }).eq("id", userId).select("id, nome, telefone, omnia_id, criado_em").maybeSingle();
          if (error) throw error;
          if (!data) throw apiError(404, "Perfil não encontrado");
          return toProfile(data);
        },
      }),
    ),
  },
});
