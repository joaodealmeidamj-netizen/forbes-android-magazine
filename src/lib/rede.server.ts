import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

import { supabaseAdmin } from "@/integrations/supabase/client.server";

import { iso, POST_COLUMNS, type PostRow, shownAuthor, TYPE_FROM_DB } from "./api-schemas/rede";

// Server-side helpers of the social operations. Reads and writes run as the signed-in person,
// so row-level security decides what they reach. Who wrote a post or a comment is the exception:
// accounts cannot read it, so only the lookups below (server key) know it.

type Client = SupabaseClient<Database>;

export const POSTS_BUCKET = "publicacoes";
export const PAGE_SIZE = 20;

const names = async (ids: string[]) => {
  const map = new Map<string, string>();
  if (ids.length === 0) return map;
  const { data, error } = await supabaseAdmin.from("perfis").select("id, nome").in("id", ids);
  if (error) throw error;
  for (const row of data) map.set(row.id, row.nome);
  return map;
};

/** Who wrote each of these posts or comments, by row id. */
export async function writersOf(table: "publicacoes" | "comentarios", ids: string[]) {
  const map = new Map<string, string>();
  if (ids.length === 0) return map;
  const { data, error } = await supabaseAdmin.from(table).select("id, autor").in("id", ids);
  if (error) throw error;
  for (const row of data) map.set(row.id, row.autor);
  return map;
}

/** The ids of the newest posts one person wrote, a page at a time. */
export async function postIdsBy(userId: string, before: string | undefined, limit: number) {
  let query = supabaseAdmin.from("publicacoes").select("id").eq("autor", userId).order("criado_em", { ascending: false }).order("id").limit(limit);
  if (before) query = query.lt("criado_em", before);
  const { data, error } = await query;
  if (error) throw error;
  return data.map((row) => row.id);
}

/** Turns post rows into what the phone shows: author names, community names, picture links, and what the caller starred or saved. */
export async function toPosts(supabase: Client, userId: string, rows: PostRow[]) {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const communityIds = [...new Set(rows.map((r) => r.comunidade_id).filter((id): id is string => !!id))];
  const writers = await writersOf("publicacoes", ids);
  const [authors, communities, stars, saves] = await Promise.all([
    names([...new Set(writers.values())]),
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
    author: shownAuthor(row.anonimo, writers.get(row.id), authors.get(writers.get(row.id) ?? "")),
    starred: starred.has(row.id),
    saved: saved.has(row.id),
    mine: writers.get(row.id) === userId,
  }));
}

export async function loadPost(supabase: Client, userId: string, id: string) {
  const { data, error } = await supabase.from("publicacoes").select(POST_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return (await toPosts(supabase, userId, [data]))[0] ?? null;
}

export { names as authorNames };
