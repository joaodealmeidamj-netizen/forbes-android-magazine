import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiHandlers, apiPatch } from "@/lib/api-route";
import { FolderName } from "@/lib/api-schemas/nuvem";
import { removeStored } from "@/lib/nuvem.server";

const Count = z.object({ count: z.number() });

export const Route = createFileRoute("/api/public/nuvem/pastas")({
  server: {
    handlers: apiHandlers(
      apiPatch({
        name: "renameCloudFolder",
        summary: "Moves every file of one folder of the account to another folder name.",
        input: z.object({ from: FolderName, to: FolderName.min(1) }),
        output: Count,
        handler: async ({ input, supabase, userId }) => {
          const { data, error } = await supabase.from("ficheiros_nuvem").update({ pasta: input.to }).eq("dono", userId).eq("pasta", input.from).select("id");
          if (error) throw error;
          return { count: data.length };
        },
      }),
      apiDelete({
        name: "deleteCloudFolder",
        summary: "Deletes every file of one folder of the account, bytes included.",
        input: z.object({ name: FolderName }),
        output: Count,
        handler: async ({ input, supabase, userId }) => {
          let count = 0;
          // In pages, so a folder with more files than one answer holds is emptied whole.
          for (;;) {
            const { data, error } = await supabase.from("ficheiros_nuvem").select("id, caminho_storage").eq("dono", userId).eq("pasta", input.name).limit(500);
            if (error) throw error;
            if (data.length === 0) break;
            await removeStored(supabase, data.map((row) => row.caminho_storage));
            const gone = await supabase.from("ficheiros_nuvem").delete().eq("dono", userId).in("id", data.map((row) => row.id));
            if (gone.error) throw gone.error;
            count += data.length;
          }
          return { count };
        },
      }),
    ),
  },
});
