import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { Post, POST_COLUMNS, type PostRow, PostType, TYPE_TO_DB } from "@/lib/api-schemas/rede";
import { loadPost, loose, myPostIds, PAGE_SIZE, toPosts } from "@/lib/rede.server";

export const Route = createFileRoute("/api/public/rede/publicacoes")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listPosts",
        summary: "The feed, newest first. `questionsOnly` keeps only questions; `communityId`, `savedOnly` and `mineOnly` narrow it. `before` is the createdAt of the last post already shown. With `ranked` the posts come in order of stars (a community's best first) and `offset` is the `next` of the page before. Posts by people the caller blocked are left out.",
        input: z.object({
          questionsOnly: z.boolean().optional(),
          communityId: z.uuid().optional(),
          savedOnly: z.boolean().optional(),
          mineOnly: z.boolean().optional(),
          before: z.iso.datetime({ offset: true }).optional(),
          ranked: z.boolean().optional(),
          offset: z.number().int().min(0).max(2000).optional(),
        }),
        output: z.object({ posts: z.array(Post), next: z.string().nullable() }),
        handler: async ({ input, supabase, userId }) => {
          const from = input.ranked ? (input.offset ?? 0) : 0;
          let query = loose(supabase).from("publicacoes").select(POST_COLUMNS);
          // Ranked: what people starred comes first, so good posts rise and the reputation stays on the content.
          query = input.ranked
            ? query.order("estrelas_total", { ascending: false }).order("criado_em", { ascending: false }).order("id").range(from, from + PAGE_SIZE)
            : query.order("criado_em", { ascending: false }).order("id").limit(PAGE_SIZE + 1);
          if (input.questionsOnly) query = query.eq("tipo", "pergunta");
          if (input.communityId) query = query.eq("comunidade_id", input.communityId);
          if (input.mineOnly) query = query.in("id", await myPostIds(userId));
          if (input.before && !input.ranked) query = query.lt("criado_em", input.before);
          if (input.savedOnly) {
            const { data: saved, error: savedError } = await supabase.from("guardados").select("publicacao_id").eq("utilizador", userId).order("criado_em", { ascending: false }).limit(200);
            if (savedError) throw savedError;
            query = query.in("id", saved.length ? saved.map((s) => s.publicacao_id) : ["00000000-0000-0000-0000-000000000000"]);
          }
          const { data, error } = await query;
          if (error) throw error;
          const rows = (data ?? []) as PostRow[];
          const page = rows.slice(0, PAGE_SIZE);
          const posts = await toPosts(supabase, userId, page);
          const last = page[page.length - 1];
          const more = rows.length > PAGE_SIZE && last;
          return { posts, next: more ? (input.ranked ? String(from + PAGE_SIZE) : new Date(last.criado_em).toISOString()) : null };
        },
      }),
      apiPost({
        name: "createPost",
        summary: "Publishes a photo, an article or a question. A photo needs `imagePath` from createPostImage; articles and questions need a title. `anonymous` hides the name from everyone (articles and questions only); the server still knows who published.",
        input: z.object({
          type: PostType,
          title: z.string().trim().min(1).max(120).optional(),
          text: z.string().trim().max(5000).default(""),
          imagePath: z.string().max(300).optional(),
          communityId: z.uuid().optional(),
          anonymous: z.boolean().default(false),
        }),
        output: Post,
        handler: async ({ input, supabase, userId }) => {
          if (input.type === "photo" && !input.imagePath) throw apiError(400, "Escolhe uma imagem para a publicação.");
          if (input.type !== "photo" && !input.title) throw apiError(400, "Escreve um título.");
          if (input.imagePath && !input.imagePath.startsWith(`${userId}/`)) throw apiError(400, "Imagem inválida.");
          if (input.anonymous && input.type === "photo") throw apiError(400, "Só podes publicar como anónimo num artigo ou numa pergunta.");
          const { data, error } = await loose(supabase)
            .from("publicacoes")
            .insert({ tipo: TYPE_TO_DB[input.type], titulo: input.title ?? null, texto: input.text, imagem_caminho: input.imagePath ?? null, comunidade_id: input.communityId ?? null, anonimo: input.anonymous })
            .select("id")
            .single();
          if (error) throw error;
          const post = await loadPost(supabase, userId, (data as { id: string }).id);
          if (!post) throw apiError(404, "Publicação não encontrada");
          return post;
        },
      }),
    ),
  },
});
