// The Starbook ID: what it looks like, and reading one that somebody typed. Pure, so it can be tested.

/** Looks like OMN4829105: OMN and then only numbers. Only a stand-in until the server gives the account its own. */
export function makeId(): string {
  let digits = "";
  for (let i = 0; i < 7; i++) digits += Math.floor(Math.random() * 10);
  return `OMN${digits}`;
}

/**
 * Normalises what was typed ("omn 482 9105" becomes "OMN4829105") and says whether it has the shape of an ID:
 * OMN and then numbers. The first accounts have an older ID, OMN-7K2P9Q, which is still understood.
 */
export function parseId(text: string): string | null {
  const clean = text.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (/^OMN\d{6,9}$/.test(clean)) return clean;
  return /^OMN[A-HJ-NP-Z2-9]{6}$/.test(clean) ? `OMN-${clean.slice(3)}` : null;
}

/** Whether two IDs are the same one, whatever the dash and the capitals. */
export const sameId = (a: string, b: string) => a.toUpperCase().replace(/[^A-Z0-9]/g, "") === b.toUpperCase().replace(/[^A-Z0-9]/g, "");

