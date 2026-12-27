import { createHash } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

import { ANONYMOUS_NAME, iso, POST_COLUMNS, type PostRow, TYPE_FROM_DB } from "./api-schemas/rede";

// Server-side helpers of the social operations. Every call runs as the signed-in person, so row-level security
// decides what they reach. Who wrote what is the one exception: the phone's own database access cannot read it
// (so an anonymous author cannot be found out by asking the database), and only this server reads it, with the
// administrator client, to show names, mark "mine", hide blocked people and handle reports.

type Client = SupabaseClient<Database>;
/** A client that does not check column names: the tables below gained columns after the generated types were made. */
export type Loose = SupabaseClient;

export const POSTS_BUCKET = "publicacoes";
export const AVATARS_BUCKET = "avatares";
export const PAGE_SIZE = 20;
const NOBODY = "00000000-0000-0000-0000-000000000000";

export const loose = (supabase: Client) => supabase as unknown as Loose;

export async function admin(): Promise<Loose> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as Loose;
}

/** A code for "the author of this post or comment": steady for that one post, and unrelated to the person or to any other post. */
export function pseudonym(kind: "post" | "comment", id: string) {
  const h = createHash("sha256").update(`omnia-author|${kind}|${id}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** Who wrote each post or comment. Server only. */
export async function authorsOf(table: "publicacoes" | "comentarios", ids: string[]) {
  const map = new Map<string, string>();
  if (ids.length === 0) return map;
  const { data, error } = await (await admin()).from(table).select("id, autor").in("id", ids);
  if (error) throw error;
  for (const row of (data ?? []) as { id: string; autor: string }[]) map.set(row.id, row.autor);
  return map;
}

export type Shown = { name: string; avatarUrl: string | null };

/** The name and photo people chose to show. Never the phone number or the Starbook ID. */
export async function displayNames(ids: string[]) {
  const map = new Map<string, Shown>();
  if (ids.length === 0) return map;
  const db = await admin();
  const { data, error } = await db.from("perfis").select("id, nome, avatar_caminho").in("id", ids);
  if (error) throw error;
  for (const row of (data ?? []) as { id: string; nome: string | null; avatar_caminho: string | null }[]) {
    map.set(row.id, {
      name: row.nome?.trim() || "Utilizador",
      avatarUrl: row.avatar_caminho ? db.storage.from(AVATARS_BUCKET).getPublicUrl(row.avatar_caminho).data.publicUrl : null,
    });
  }
  return map;
}

/** What an author looks like on a post or comment: the chosen name and photo, or just "Anónimo" with no photo. */
export function authorOf(kind: "post" | "comment", id: string, anonymous: boolean, shown: Shown | undefined) {
  return anonymous
    ? { id: pseudonym(kind, id), name: ANONYMOUS_NAME, avatarUrl: null }
    : { id: pseudonym(kind, id), name: shown?.name ?? "Utilizador", avatarUrl: shown?.avatarUrl ?? null };
}

/** The people this person blocked. */
export async function blockedBy(userId: string) {
  const { data, error } = await (await admin()).from("bloqueios").select("bloqueado").eq("bloqueador", userId);
  if (error) throw error;
  return new Set(((data ?? []) as { bloqueado: string }[]).map((r) => r.bloqueado));
}

/** The ids of the caller's own posts, newest first. */
export async function myPostIds(userId: string) {
  const { data, error } = await (await admin()).from("publicacoes").select("id").eq("autor", userId).order("criado_em", { ascending: false }).limit(500);
  if (error) throw error;
  const ids = ((data ?? []) as { id: string }[]).map((r) => r.id);
  return ids.length ? ids : [NOBODY];
}

/** True for a post or comment written by someone the caller blocked (never for the caller's own). */
export const isHidden = (author: string | undefined, userId: string, blocked: Set<string>) => Boolean(author) && author !== userId && blocked.has(author as string);

/** Turns post rows into what the phone shows: the name each person chose (or "Anónimo"), community names, picture links, and what the caller starred or saved. Posts by blocked people are left out. */
export async function toPosts(supabase: Client, userId: string, rows: PostRow[]) {
  if (rows.length === 0) return [];
  const db = loose(supabase);
  const [owners, blocked] = await Promise.all([authorsOf("publicacoes", rows.map((r) => r.id)), blockedBy(userId)]);
  const shown = rows.filter((r) => !isHidden(owners.get(r.id), userId, blocked));
  if (shown.length === 0) return [];
  const ids = shown.map((r) => r.id);
  const communityIds = [...new Set(shown.map((r) => r.comunidade_id).filter((id): id is string => !!id))];
  const named = [...new Set(shown.filter((r) => !r.anonimo).map((r) => owners.get(r.id)).filter((id): id is string => !!id))];
  const [names, communities, stars, saves] = await Promise.all([
    displayNames(named),
    communityIds.length ? db.from("comunidades").select("id, nome").in("id", communityIds) : Promise.resolve({ data: [], error: null }),
    db.from("estrelas").select("publicacao_id").eq("utilizador", userId).in("publicacao_id", ids),
    db.from("guardados").select("publicacao_id").eq("utilizador", userId).in("publicacao_id", ids),
  ]);
  if (communities.error) throw communities.error;
  if (stars.error) throw stars.error;
  if (saves.error) throw saves.error;
  const communityName = new Map(((communities.data ?? []) as { id: string; nome: string }[]).map((c) => [c.id, c.nome]));
  const starred = new Set(((stars.data ?? []) as { publicacao_id: string }[]).map((s) => s.publicacao_id));
  const saved = new Set(((saves.data ?? []) as { publicacao_id: string }[]).map((s) => s.publicacao_id));
  return shown.map((row) => {
    const owner = owners.get(row.id);
    return {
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
      author: authorOf("post", row.id, row.anonimo, owner ? names.get(owner) : undefined),
      starred: starred.has(row.id),
      saved: saved.has(row.id),
      mine: owner === userId,
      anonymous: row.anonimo,
    };
  });
}

export async function loadPost(supabase: Client, userId: string, id: string) {
  const { data, error } = await loose(supabase).from("publicacoes").select(POST_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return (await toPosts(supabase, userId, [data as PostRow]))[0] ?? null;
}
