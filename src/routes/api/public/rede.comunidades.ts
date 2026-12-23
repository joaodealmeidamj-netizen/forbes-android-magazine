import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { Community, CommunityName } from "@/lib/api-schemas/rede";

const COLUMNS = "id, nome, descricao, membros_total";
type Row = { id: string; nome: string; descricao: string; membros_total: number };
const toCommunity = (row: Row, joined: boolean) => ({ id: row.id, name: row.nome, description: row.descricao, members: row.membros_total, joined });

export const Route = createFileRoute("/api/public/rede/comunidades")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listCommunities",
        summary: "Every community, the biggest first, with whether the caller belongs to it.",
        output: z.object({ communities: z.array(Community) }),
        handler: async ({ supabase, userId }) => {
          const [all, mine] = await Promise.all([
            supabase.from("comunidades").select(COLUMNS).order("membros_total", { ascending: false }).order("criado_em", { ascending: false }).limit(200),
            supabase.from("membros_comunidade").select("comunidade_id").eq("utilizador", userId),
          ]);
          if (all.error) throw all.error;
          if (mine.error) throw mine.error;
          const joined = new Set(mine.data.map((m) => m.comunidade_id));
          return { communities: all.data.map((row) => toCommunity(row, joined.has(row.id))) };
        },
      }),
      apiPost({
        name: "createCommunity",
        summary: "Creates a community; its creator joins it.",
        input: z.object({ name: CommunityName, description: z.string().trim().max(200).default("") }),
        output: Community,
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase.from("comunidades").insert({ nome: input.name, descricao: input.description }).select(COLUMNS).single();
          if (error) throw error;
          return toCommunity(data, true);
        },
      }),
    ),
  },
});
