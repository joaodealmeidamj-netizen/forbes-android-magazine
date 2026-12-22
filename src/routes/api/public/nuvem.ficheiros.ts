import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { CloudFile, FILE_COLUMNS, type FileRow, toCloudFile } from "@/lib/api-schemas/nuvem";
import { BUCKET, cloudSpace, full } from "@/lib/nuvem.server";

const PAGE = 1000;

/** Keeps the file's ending and letters, and nothing a storage path cannot hold. */
const storageName = (name: string) => name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9._-]/g, "_").slice(-100) || "ficheiro";

export const Route = createFileRoute("/api/public/nuvem/ficheiros")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listCloudFiles",
        summary: "Every file of the signed-in account, newest first, with the space used and the 500 MB limit.",
        output: z.object({ files: z.array(CloudFile), usedBytes: z.number(), limitBytes: z.number() }),
        handler: async ({ supabase, userId }) => {
          const rows: FileRow[] = [];
          // The data API answers at most 1000 rows at a time: read on until a short page.
          for (;;) {
            const { data, error } = await supabase
              .from("ficheiros_nuvem")
              .select(FILE_COLUMNS)
              .eq("dono", userId)
              .order("criado_em", { ascending: false })
              .order("id")
              .range(rows.length, rows.length + PAGE - 1);
            if (error) throw error;
            rows.push(...data);
            if (data.length === 0 || data.length < PAGE) break;
          }
          return { files: rows.map(toCloudFile), ...(await cloudSpace(supabase)) };
        },
      }),
      apiPost({
        name: "createCloudUpload",
        summary: "Checks the file fits in the account and answers where to send its bytes.",
        input: z.object({ name: z.string().trim().min(1).max(255), size: z.number().int().min(0) }),
        output: z.object({ path: z.string(), url: z.string() }),
        handler: async ({ input, supabase, userId }) => {
          const { usedBytes, limitBytes } = await cloudSpace(supabase);
          if (usedBytes + input.size > limitBytes) throw full();
          const path = `${userId}/${crypto.randomUUID()}/${storageName(input.name)}`;
          const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(path);
          // Refused by the storage rule when the account already holds 500 MB.
          if (error) throw full();
          return { path, url: data.signedUrl };
        },
      }),
    ),
  },
});

