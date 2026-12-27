// The date of birth asked when an account is created, and the age it gives. Pure, so it can be tested.

/** Nobody under this age can make an account. */
export const MIN_AGE = 13;

const pad = (n: number) => String(n).padStart(2, "0");

/** Whether day/month/year is a real calendar date (30 February is not) in the past. */
export function realDate(day: number, month: number, year: number, today = new Date()): boolean {
  if (!Number.isInteger(day) || !Number.isInteger(month) || !Number.isInteger(year)) return false;
  if (year < 1900 || month < 1 || month > 12 || day < 1) return false;
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return false;
  return date.getTime() <= today.getTime();
}

/** Full years lived on `today`. */
export function ageOn(day: number, month: number, year: number, today = new Date()): number {
  let age = today.getFullYear() - year;
  if (today.getMonth() + 1 < month || (today.getMonth() + 1 === month && today.getDate() < day)) age--;
  return age;
}

/** 2001-04-09, the form the server keeps. */
export const birthText = (day: number, month: number, year: number) => `${year}-${pad(month)}-${pad(day)}`;

export type BirthCheck = { age: number | null; error: string };

/** Checks what was typed in the three boxes. `age` is only filled when the date is real. */
export function checkBirth(day: string, month: string, year: string, today = new Date()): BirthCheck {
  if (!day.trim() || !month.trim() || year.trim().length < 4) return { age: null, error: "Escreve o dia, o mês e o ano com 4 algarismos." };
  const d = Number(day);
  const m = Number(month);
  const y = Number(year);
  if (!realDate(d, m, y, today)) return { age: null, error: "Essa data não existe. Confirma o dia, o mês e o ano." };
  const age = ageOn(d, m, y, today);
  if (age < MIN_AGE) return { age, error: `Tens de ter pelo menos ${MIN_AGE} anos para criar uma conta no Starbook.` };
  if (age > 120) return { age, error: "Confirma o ano de nascimento." };
  return { age, error: "" };
}
