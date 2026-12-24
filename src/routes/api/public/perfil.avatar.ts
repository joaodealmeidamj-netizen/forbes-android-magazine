import { createHmac, randomUUID } from "node:crypto";

import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiHandlers, apiPost, apiPut } from "@/lib/api-route";
import { admin, AVATARS_BUCKET } from "@/lib/rede.server";

const EXTENSIONS = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;

// A photo's name is random and says nothing about the person: `<random>-<signature>.<ext>`. The signature proves the
// caller was given that name, so nobody can claim someone else's file or any other file of the bucket.
const sign = (userId: string, random: string) => createHmac("sha256", process.env["SUPABASE_SERVICE_ROLE_KEY"] ?? "").update(`${userId}|${random}`).digest("hex").slice(0, 16);
const PATH = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})-([0-9a-f]{16})\.(jpg|png|webp)$/;

export const Route = createFileRoute("/api/public/perfil/avatar")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "createAvatarUpload",
        summary: "Answers where to send the bytes of a profile photo (JPEG, PNG or WebP, up to 5 MB) before choosing it with setMyAvatar.",
        input: z.object({ mime: z.enum(["image/jpeg", "image/png", "image/webp"]), size: z.number().int().min(1) }),
        output: z.object({ path: z.string(), url: z.string() }),
        handler: async ({ input, userId }) => {
          if (input.size > 5 * 1024 * 1024) throw apiError(413, "A imagem pode ter no máximo 5 MB.");
          const random = randomUUID();
          const path = `${random}-${sign(userId, random)}.${EXTENSIONS[input.mime]}`;
          const { data, error } = await (await admin()).storage.from(AVATARS_BUCKET).createSignedUploadUrl(path);
          if (error) throw apiError(400, "Não foi possível preparar o envio da imagem.");
          return { path, url: data.signedUrl };
        },
      }),
      apiPut({
        name: "setMyAvatar",
        summary: "Makes an uploaded picture the photo shown on the caller's posts and comments, and removes the one before.",
        input: z.object({ path: z.string().max(100) }),
        output: z.object({ ok: z.boolean() }),
        handler: async ({ input, userId }) => {
          const match = PATH.exec(input.path);
          if (!match || sign(userId, match[1] as string) !== match[2]) throw apiError(400, "Imagem inválida.");
          const db = await admin();
          const { data: before, error: readError } = await db.from("perfis").select("avatar_caminho").eq("id", userId).maybeSingle();
          if (readError) throw readError;
          const { error } = await db.from("perfis").update({ avatar_caminho: input.path }).eq("id", userId);
          if (error) throw error;
          const old = (before as { avatar_caminho: string | null } | null)?.avatar_caminho;
          if (old && old !== input.path) await db.storage.from(AVATARS_BUCKET).remove([old]);
          return { ok: true };
        },
      }),
      apiDelete({
        name: "removeMyAvatar",
        summary: "Takes the caller's profile photo off the server; posts show the first letter of the name again.",
        output: z.object({ ok: z.boolean() }),
        handler: async ({ userId }) => {
          const db = await admin();
          const { data: before, error: readError } = await db.from("perfis").select("avatar_caminho").eq("id", userId).maybeSingle();
          if (readError) throw readError;
          const { error } = await db.from("perfis").update({ avatar_caminho: null }).eq("id", userId);
          if (error) throw error;
          const old = (before as { avatar_caminho: string | null } | null)?.avatar_caminho;
          if (old) await db.storage.from(AVATARS_BUCKET).remove([old]);
          return { ok: true };
        },
      }),
    ),
  },
});
