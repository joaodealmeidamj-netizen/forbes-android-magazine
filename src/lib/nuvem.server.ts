import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

import { apiError } from "./api-route";

// Server-side helpers of the Starbook Cloud operations. Every call runs as the signed-in person,
// so row-level security decides what they reach.

type Client = SupabaseClient<Database>;

export const BUCKET = "nuvem";
export const FULL_MESSAGE = "Espaço da Nuvem cheio: cada conta tem 500 MB grátis.";

/** Bytes the account uses and the bytes it may use (500 MB free per account). */
export async function cloudSpace(supabase: Client): Promise<{ usedBytes: number; limitBytes: number }> {
  const [used, limit] = await Promise.all([supabase.rpc("espaco_usado_nuvem"), supabase.rpc("limite_nuvem")]);
  if (used.error) throw used.error;
  if (limit.error) throw limit.error;
  return { usedBytes: Number(used.data ?? 0), limitBytes: Number(limit.data ?? 0) };
}

/** The database refuses a file that does not fit with this hint (see public.verificar_espaco_nuvem). */
export const isFullError = (error: unknown) =>
  Boolean(error && typeof error === "object" && (error as { hint?: unknown }).hint === "limite_nuvem");

/** Removes stored files in batches; the rows are removed by the caller. */
export async function removeStored(supabase: Client, paths: string[]): Promise<void> {
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await supabase.storage.from(BUCKET).remove(paths.slice(i, i + 100));
    if (error) throw error;
  }
}

/** The real size of a stored file, or null when nothing was uploaded to that path. */
export async function storedSize(supabase: Client, path: string): Promise<number | null> {
  const cut = path.lastIndexOf("/");
  const { data, error } = await supabase.storage.from(BUCKET).list(path.slice(0, cut), { search: path.slice(cut + 1), limit: 100 });
  if (error) throw error;
  const found = data.find((entry) => entry.name === path.slice(cut + 1));
  if (!found) return null;
  const size = (found.metadata as { size?: unknown } | null)?.size;
  return typeof size === "number" ? size : 0;
}

export const full = () => apiError(413, FULL_MESSAGE);
