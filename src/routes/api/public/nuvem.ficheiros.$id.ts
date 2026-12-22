import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { BUCKET, removeStored } from "@/lib/nuvem.server";

const Id = z.object({ id: z.uuid() });
const LINK_SECONDS = 3600;

export const Route = createFileRoute("/api/public/nuvem/ficheiros/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getCloudFileUrl",
        summary: "A link, good for one hour, to open or download one of the account's files.",
        input: Id,
        output: z.object({ url: z.string(), expiresInSeconds: z.number() }),
        handler: async ({ input, supabase, userId }) => {
          const { data: row, error } = await supabase.from("ficheiros_nuvem").select("caminho_storage").eq("id", input.id).eq("dono", userId).maybeSingle();
          if (error) throw error;
          if (!row) throw apiError(404, "Ficheiro não encontrado");
          const signed = await supabase.storage.from(BUCKET).createSignedUrl(row.caminho_storage, LINK_SECONDS);
          if (signed.error) throw apiError(404, "Ficheiro não encontrado");
          return { url: signed.data.signedUrl, expiresInSeconds: LINK_SECONDS };
        },
      }),
      apiDelete({
        name: "deleteCloudFile",
        summary: "Deletes one of the account's files, bytes included.",
        input: Id,
        output: z.object({ id: z.uuid() }),
        handler: async ({ input, supabase, userId }) => {
          const { data: row, error } = await supabase.from("ficheiros_nuvem").select("caminho_storage").eq("id", input.id).eq("dono", userId).maybeSingle();
          if (error) throw error;
          if (!row) throw apiError(404, "Ficheiro não encontrado");
          await removeStored(supabase, [row.caminho_storage]);
          const gone = await supabase.from("ficheiros_nuvem").delete().eq("id", input.id).eq("dono", userId);
          if (gone.error) throw gone.error;
          return { id: input.id };
        },
      }),
    ),
  },
});
