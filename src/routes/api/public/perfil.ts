import { createFileRoute } from "@tanstack/react-router";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { Profile, toProfile } from "@/lib/api-schemas/nuvem";

export const Route = createFileRoute("/api/public/perfil")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getMyProfile",
        summary: "The signed-in person's name, phone number and Starbook ID.",
        output: Profile,
        handler: async ({ supabase, userId }) => {
          const { data, error } = await supabase.from("perfis").select("id, nome, telefone, omnia_id, criado_em").eq("id", userId).maybeSingle();
          if (error) throw error;
          if (!data) throw apiError(404, "Perfil não encontrado");
          return toProfile(data);
        },
      }),
    ),
  },
});
