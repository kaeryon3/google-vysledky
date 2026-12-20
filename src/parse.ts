import type { SearchResult } from './types.ts';

/**
 * Picks the organic results out of a raw SerpAPI response.
 * Ads, "People also ask", maps etc. live in other keys, so they are ignored.
 * Entries without a title or a link are skipped instead of breaking the export.
 */
export function parseOrganicResults(raw: unknown): SearchResult[] {
  if (!isObject(raw) || !Array.isArray(raw.organic_results)) return [];

  const results: SearchResult[] = [];
  for (const item of raw.organic_results) {
    if (!isObject(item)) continue;
    const { title, link } = item;
    if (typeof title !== 'string' || title === '' || typeof link !== 'string' || link === '') continue;

    results.push({
      position: typeof item.position === 'number' ? item.position : results.length + 1,
      title,
      url: link,
      displayedUrl: typeof item.displayed_link === 'string' ? item.displayed_link : link,
      snippet: typeof item.snippet === 'string' ? item.snippet : '',
    });
  }
  return results.sort((a, b) => a.position - b.position);
}

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
