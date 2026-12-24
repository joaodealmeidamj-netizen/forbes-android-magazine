import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { Post, POST_COLUMNS, PostType, TYPE_TO_DB } from "@/lib/api-schemas/rede";
import { loadPost, PAGE_SIZE, postIdsBy, toPosts } from "@/lib/rede.server";

export const Route = createFileRoute("/api/public/rede/publicacoes")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listPosts",
        summary: "The feed, newest first. `questions` keeps only questions; `communityId`, `savedOnly` and `mineOnly` narrow it. `before` is the createdAt of the last post already shown.",
        input: z.object({
          questionsOnly: z.boolean().optional(),
          communityId: z.uuid().optional(),
          savedOnly: z.boolean().optional(),
          mineOnly: z.boolean().optional(),
          before: z.iso.datetime({ offset: true }).optional(),
        }),
        output: z.object({ posts: z.array(Post), next: z.string().nullable() }),
        handler: async ({ input, supabase, userId }) => {
          let query = supabase.from("publicacoes").select(POST_COLUMNS).order("criado_em", { ascending: false }).order("id").limit(PAGE_SIZE + 1);
          if (input.questionsOnly) query = query.eq("tipo", "pergunta");
          if (input.communityId) query = query.eq("comunidade_id", input.communityId);
          if (input.mineOnly) {
            // Accounts cannot filter by author, so the server finds the caller's posts first.
            const mine = await postIdsBy(userId, input.before, PAGE_SIZE + 1);
            query = query.in("id", mine.length ? mine : ["00000000-0000-0000-0000-000000000000"]);
          }
          if (input.before) query = query.lt("criado_em", input.before);
          if (input.savedOnly) {
            const { data: saved, error: savedError } = await supabase.from("guardados").select("publicacao_id").eq("utilizador", userId).order("criado_em", { ascending: false }).limit(200);
            if (savedError) throw savedError;
            query = query.in("id", saved.length ? saved.map((s) => s.publicacao_id) : ["00000000-0000-0000-0000-000000000000"]);
          }
          const { data, error } = await query;
          if (error) throw error;
          const page = data.slice(0, PAGE_SIZE);
          const posts = await toPosts(supabase, userId, page);
          const last = page[page.length - 1];
          return { posts, next: data.length > PAGE_SIZE && last ? new Date(last.criado_em).toISOString() : null };
        },
      }),
      apiPost({
        name: "createPost",
        summary: "Publishes a photo, an article or a question. A photo needs `imagePath` from createPostImage; articles and questions need a title.",
        input: z.object({
          type: PostType,
          title: z.string().trim().min(1).max(120).optional(),
          text: z.string().trim().max(5000).default(""),
          imagePath: z.string().max(300).optional(),
          communityId: z.uuid().optional(),
        }),
        output: Post,
        handler: async ({ input, supabase, userId }) => {
          if (input.type === "photo" && !input.imagePath) throw apiError(400, "Escolhe uma imagem para a publicação.");
          if (input.type !== "photo" && !input.title) throw apiError(400, "Escreve um título.");
          if (input.imagePath && !input.imagePath.startsWith(`${userId}/`)) throw apiError(400, "Imagem inválida.");
          const { data, error } = await supabase
            .from("publicacoes")
            .insert({ tipo: TYPE_TO_DB[input.type], titulo: input.title ?? null, texto: input.text, imagem_caminho: input.imagePath ?? null, comunidade_id: input.communityId ?? null })
            .select("id")
            .single();
          if (error) throw error;
          const post = await loadPost(supabase, userId, data.id);
          if (!post) throw apiError(404, "Publicação não encontrada");
          return post;
        },
      }),
    ),
  },
});
