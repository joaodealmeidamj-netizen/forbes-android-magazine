import { checkBirth } from "./birth";
import { supabase } from "./supabase";

// Starbook Cloud accounts: phone number + password. The server signs people in by email, so the
// number becomes an internal address (244900000000@omnia.app) that never receives mail; the
// name is saved in `perfis` by the server when the account is created.
// lib/account.ts calls these; the profile itself is read through the getMyProfile operation.

const EMAIL_DOMAIN = "omnia.app";
const DEFAULT_COUNTRY_CODE = "244";

/** `invalid`: what was typed is wrong. `network`: the server did not answer, so trying again may work. */
export type CloudResult<T> = { ok: true; value: T } | { ok: false; error: string; reason: "invalid" | "network" };

/** "+244 900 000 000", "00244900000000" and "900000000" all become "244900000000". */
export function normalizePhone(input: string): string | null {
  let digits = input.replace(/\D/g, "").replace(/^00/, "");
  if (digits.length === 9) digits = DEFAULT_COUNTRY_CODE + digits;
  return digits.length >= 10 && digits.length <= 15 ? digits : null;
}

export const phoneToEmail = (phone: string) => `${phone}@${EMAIL_DOMAIN}`;

const fail = (error: string, reason: "invalid" | "network" = "invalid") => ({ ok: false as const, error, reason });

export async function createCloudAccount(input: {
  name: string;
  phone: string;
  password: string;
  omniaId?: string;
  /** 2001-04-09. Saved with the account; under 13 is refused here and, once the server checks it, there too. */
  birthDate?: string;
  gender?: string;
}): Promise<CloudResult<{ userId: string }>> {
  const phone = normalizePhone(input.phone);
  if (!phone) return fail("Número de telefone inválido.");
  if (!input.name.trim()) return fail("Escreve o teu nome.");
  if (input.password.length < 6) return fail("A senha precisa de pelo menos 6 caracteres.");
  if (input.birthDate) {
    const [year, month, day] = input.birthDate.split("-");
    const born = checkBirth(day, month, year);
    if (born.error) return fail(born.error);
  }

  const { data, error } = await supabase.auth.signUp({
    email: phoneToEmail(phone),
    password: input.password,
    options: {
      data: {
        nome: input.name.trim(),
        ...(input.omniaId ? { omnia_id: input.omniaId } : {}),
        ...(input.birthDate ? { data_nascimento: input.birthDate } : {}),
        ...(input.gender ? { genero: input.gender } : {}),
      },
    },
  });
  if (error) {
    return /already registered|already exists/i.test(error.message)
      ? fail("Já existe uma conta com este número. Entra com a tua senha.")
      : fail("Não foi possível criar a conta. Verifica a internet e tenta de novo.", "network");
  }
  if (!data.user || !data.session) return fail("Não foi possível criar a conta. Tenta de novo.", "network");
  return { ok: true, value: { userId: data.user.id } };
}

export async function signInToCloud(input: { phone: string; password: string }): Promise<CloudResult<{ userId: string }>> {
  const phone = normalizePhone(input.phone);
  if (!phone) return fail("Número de telefone inválido.");
  const { data, error } = await supabase.auth.signInWithPassword({ email: phoneToEmail(phone), password: input.password });
  if (error || !data.user) {
    return error && /invalid login/i.test(error.message) ? fail("Número ou senha incorretos.") : fail("Não foi possível entrar. Tenta de novo.", "network");
  }
  return { ok: true, value: { userId: data.user.id } };
}

export async function signOutOfCloud(): Promise<void> {
  await supabase.auth.signOut();
}
