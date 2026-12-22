import { supabase } from "./supabase";

// Omnia Cloud accounts: phone number + password. The server signs people in by email, so the
// number becomes an internal address (244900000000@omnia.app) that never receives mail; the
// name is saved in `perfis` by the server when the account is created.
// Nothing in the app calls this yet: lib/account.ts still keeps the account on the phone.

const EMAIL_DOMAIN = "omnia.app";
const DEFAULT_COUNTRY_CODE = "244";

export type CloudProfile = { id: string; nome: string; telefone: string; omnia_id: string; criado_em: string };
export type CloudResult<T> = { ok: true; value: T } | { ok: false; error: string };

/** "+244 900 000 000", "00244900000000" and "900000000" all become "244900000000". */
export function normalizePhone(input: string): string | null {
  let digits = input.replace(/\D/g, "").replace(/^00/, "");
  if (digits.length === 9) digits = DEFAULT_COUNTRY_CODE + digits;
  return digits.length >= 10 && digits.length <= 15 ? digits : null;
}

export const phoneToEmail = (phone: string) => `${phone}@${EMAIL_DOMAIN}`;

const fail = (error: string) => ({ ok: false as const, error });

export async function createCloudAccount(input: {
  name: string;
  phone: string;
  password: string;
  omniaId?: string;
}): Promise<CloudResult<{ userId: string }>> {
  const phone = normalizePhone(input.phone);
  if (!phone) return fail("Número de telefone inválido.");
  if (!input.name.trim()) return fail("Escreve o teu nome.");
  if (input.password.length < 6) return fail("A senha precisa de pelo menos 6 caracteres.");

  const { data, error } = await supabase.auth.signUp({
    email: phoneToEmail(phone),
    password: input.password,
    options: { data: { nome: input.name.trim(), ...(input.omniaId ? { omnia_id: input.omniaId } : {}) } },
  });
  if (error) {
    return fail(/already registered|already exists/i.test(error.message) ? "Já existe uma conta com este número." : "Não foi possível criar a conta. Tenta de novo.");
  }
  if (!data.user || !data.session) return fail("Não foi possível criar a conta. Tenta de novo.");
  return { ok: true, value: { userId: data.user.id } };
}

export async function signInToCloud(input: { phone: string; password: string }): Promise<CloudResult<{ userId: string }>> {
  const phone = normalizePhone(input.phone);
  if (!phone) return fail("Número de telefone inválido.");
  const { data, error } = await supabase.auth.signInWithPassword({ email: phoneToEmail(phone), password: input.password });
  if (error || !data.user) {
    return fail(error && /invalid login/i.test(error.message) ? "Número ou senha incorretos." : "Não foi possível entrar. Tenta de novo.");
  }
  return { ok: true, value: { userId: data.user.id } };
}

export async function signOutOfCloud(): Promise<void> {
  await supabase.auth.signOut();
}

/** The signed-in person's profile, or null when nobody is signed in. */
export async function getCloudProfile(): Promise<CloudProfile | null> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const { data } = await supabase.from("perfis").select("id, nome, telefone, omnia_id, criado_em").eq("id", auth.user.id).maybeSingle();
  return (data as CloudProfile | null) ?? null;
}
