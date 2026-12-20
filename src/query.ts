export const MAX_QUERY_LENGTH = 200;

export type QueryCheck = { ok: true; query: string } | { ok: false; error: string };

/** Trims the keyword and rejects empty or overly long input before any paid API call. */
export function validateQuery(raw: string | null): QueryCheck {
  const query = (raw ?? '').trim().replace(/\s+/g, ' ');
  if (query === '') return { ok: false, error: 'Zadejte klíčové slovo.' };
  if (query.length > MAX_QUERY_LENGTH) {
    return { ok: false, error: `Klíčové slovo může mít nejvýše ${MAX_QUERY_LENGTH} znaků.` };
  }
  return { ok: true, query };
}
