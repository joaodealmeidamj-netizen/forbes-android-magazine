import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

import { iso, POST_COLUMNS, type PostRow, TYPE_FROM_DB } from "./api-schemas/rede";

// Server-side helpers of the social operations. Every call runs as the signed-in person,
// so row-level security decides what they reach.

type Client = SupabaseClient<Database>;

export const POSTS_BUCKET = "publicacoes";
export const PAGE_SIZE = 20;

const names = async (supabase: Client, ids: string[]) => {
  const map = new Map<string, string>();
  if (ids.length === 0) return map;
  const { data, error } = await supabase.from("autores").select("id, nome").in("id", ids);
  if (error) throw error;
  for (const row of data) if (row.id) map.set(row.id, row.nome ?? "Utilizador");
  return map;
};

/** Turns post rows into what the phone shows: author names, community names, picture links, and what the caller starred or saved. */
export async function toPosts(supabase: Client, userId: string, rows: PostRow[]) {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const communityIds = [...new Set(rows.map((r) => r.comunidade_id).filter((id): id is string => !!id))];
  const [authors, communities, stars, saves] = await Promise.all([
    names(supabase, [...new Set(rows.map((r) => r.autor))]),
    communityIds.length ? supabase.from("comunidades").select("id, nome").in("id", communityIds) : Promise.resolve({ data: [], error: null }),
    supabase.from("estrelas").select("publicacao_id").eq("utilizador", userId).in("publicacao_id", ids),
    supabase.from("guardados").select("publicacao_id").eq("utilizador", userId).in("publicacao_id", ids),
  ]);
  if (communities.error) throw communities.error;
  if (stars.error) throw stars.error;
  if (saves.error) throw saves.error;
  const communityName = new Map((communities.data ?? []).map((c) => [c.id, c.nome]));
  const starred = new Set(stars.data.map((s) => s.publicacao_id));
  const saved = new Set(saves.data.map((s) => s.publicacao_id));
  return rows.map((row) => ({
    id: row.id,
    type: TYPE_FROM_DB[row.tipo as keyof typeof TYPE_FROM_DB] ?? ("article" as const),
    title: row.titulo,
    text: row.texto,
    imageUrl: row.imagem_caminho ? supabase.storage.from(POSTS_BUCKET).getPublicUrl(row.imagem_caminho).data.publicUrl : null,
    community: row.comunidade_id && communityName.has(row.comunidade_id) ? { id: row.comunidade_id, name: communityName.get(row.comunidade_id) as string } : null,
    resolved: row.resolvida,
    stars: row.estrelas_total,
    comments: row.comentarios_total,
    createdAt: iso(row.criado_em),
    author: { id: row.autor, name: authors.get(row.autor) ?? "Utilizador" },
    starred: starred.has(row.id),
    saved: saved.has(row.id),
    mine: row.autor === userId,
  }));
}

export async function loadPost(supabase: Client, userId: string, id: string) {
  const { data, error } = await supabase.from("publicacoes").select(POST_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return (await toPosts(supabase, userId, [data]))[0] ?? null;
}

export { names as authorNames };
