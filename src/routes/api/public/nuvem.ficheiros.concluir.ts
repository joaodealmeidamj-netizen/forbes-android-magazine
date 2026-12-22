import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { CloudFile, FILE_COLUMNS, FolderName, toCloudFile } from "@/lib/api-schemas/nuvem";
import { full, isFullError, removeStored, storedSize } from "@/lib/nuvem.server";

export const Route = createFileRoute("/api/public/nuvem/ficheiros/concluir")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "finishCloudUpload",
        summary: "Records an uploaded file in the account, with the size the storage really holds.",
        input: z.object({
          path: z.string().min(1).max(500),
          name: z.string().trim().min(1).max(255),
          folder: FolderName,
          mime: z.string().max(120).nullable().optional(),
        }),
        output: CloudFile,
        handler: async ({ input, supabase, userId }) => {
          if (!input.path.startsWith(`${userId}/`) || input.path.includes("..")) throw apiError(403, "Not allowed");
          const size = await storedSize(supabase, input.path);
          if (size === null) throw apiError(404, "O ficheiro não chegou à nuvem.");
          const { data, error } = await supabase
            .from("ficheiros_nuvem")
            .insert({ nome: input.name, pasta: input.folder, tipo: input.mime ?? null, tamanho: size, caminho_storage: input.path })
            .select(FILE_COLUMNS)
            .single();
          if (error) {
            // Does not fit after all: the bytes go too, so they do not take space unseen.
            if (isFullError(error)) {
              await removeStored(supabase, [input.path]);
              throw full();
            }
            throw error;
          }
          return toCloudFile(data);
        },
      }),
    ),
  },
});
