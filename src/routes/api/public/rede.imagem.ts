import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { POSTS_BUCKET } from "@/lib/rede.server";

const EXTENSIONS = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;

export const Route = createFileRoute("/api/public/rede/imagem")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "createPostImage",
        summary: "Answers where to send a picture's bytes (JPEG, PNG or WebP, up to 5 MB) before publishing it.",
        input: z.object({ mime: z.enum(["image/jpeg", "image/png", "image/webp"]), size: z.number().int().min(1) }),
        output: z.object({ path: z.string(), url: z.string() }),
        handler: async ({ input, supabase, userId }) => {
          if (input.size > 5 * 1024 * 1024) throw apiError(413, "A imagem pode ter no máximo 5 MB.");
          const path = `${userId}/${crypto.randomUUID()}.${EXTENSIONS[input.mime]}`;
          const { data, error } = await supabase.storage.from(POSTS_BUCKET).createSignedUploadUrl(path);
          if (error) throw apiError(400, "Não foi possível preparar o envio da imagem.");
          return { path, url: data.signedUrl };
        },
      }),
    ),
  },
});
