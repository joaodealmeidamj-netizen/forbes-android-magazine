// The accounts that have signed in on this phone, to switch between them. Pure, so it can be tested.
// Only what is shown is kept (name, number, Starbook ID): never a password or a session.

export type KnownAccount = { phone: string; name: string; omniaId?: string; lastUsed: number };

const MAX_KNOWN = 8;

/** Adds the account, or updates it when its number is already there. The most recently used comes first. */
export function upsertAccount(list: KnownAccount[], account: { phone: string; name: string; omniaId?: string }, now: number): KnownAccount[] {
  const rest = list.filter((a) => a.phone !== account.phone);
  return [{ phone: account.phone, name: account.name, omniaId: account.omniaId, lastUsed: now }, ...rest].slice(0, MAX_KNOWN);
}

export const removeAccount = (list: KnownAccount[], phone: string): KnownAccount[] => list.filter((a) => a.phone !== phone);

/** 923456789 shown as 923 *** 789, so the list does not show the whole number. */
export const maskedPhone = (phone: string) => (phone.length === 9 ? `${phone.slice(0, 3)} *** ${phone.slice(6)}` : phone);
