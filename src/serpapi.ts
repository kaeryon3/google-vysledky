import { isObject, parseOrganicResults } from './parse.ts';
import type { SearchFn, SearchResponse } from './types.ts';

export class SearchError extends Error {
    constructor(message: string, options?: ErrorOptions) {
        super(message, options);
        this.name = 'SearchError';
    }
}

export interface SerpApiOptions {
    apiKey: string;
    fetchFn?: typeof fetch;
    cacheTtlMs?: number;
    now?: () => number;
}

const SERPAPI_URL = 'https://serpapi.com/search.json';
const NO_RESULTS = /hasn't returned any results/i;
const MAX_CACHE_ENTRIES = 100;
const SOURCE = 'google.cz, 1. strana, přirozené výsledky (SerpAPI)';

export function createSerpApiSearch(options: SerpApiOptions): SearchFn {
    const {
        apiKey,
        fetchFn = fetch,
        cacheTtlMs = 10 * 60_000,
        now = Date.now,
    } = options;
    const cache = new Map<string, { expires: number; value: SearchResponse }>();

    return async function search(query) {
        const key = query.toLowerCase();
        const hit = cache.get(key);
        if (hit && hit.expires > now()) return hit.value;

        const url = new URL(SERPAPI_URL);
        url.search = new URLSearchParams({
            engine: 'google',
            q: query,
            google_domain: 'google.cz',
            gl: 'cz',
            hl: 'cs',
            api_key: apiKey,
        }).toString();

        let response: Response;
        try {
            response = await fetchFn(url, {
                signal: AbortSignal.timeout(15_000),
            });
        } catch (err) {
            throw new SearchError(
                'Vyhledávání se nepodařilo (síť nebo vypršel čas).',
                { cause: err },
            );
        }

        const body: unknown = await response.json().catch(() => null);
        const apiError =
            isObject(body) && typeof body.error === 'string'
                ? body.error
                : null;

        if (apiError !== null && NO_RESULTS.test(apiError)) {
            return remember(key, {
                query,
                searchedAt: new Date(now()).toISOString(),
                source: SOURCE,
                results: [],
            });
        }
        if (!response.ok || apiError !== null) {
            throw new SearchError(
                `Vyhledávací API vrátilo chybu: ${apiError ?? `HTTP ${response.status}`}`,
            );
        }

        return remember(key, {
            query,
            searchedAt: new Date(now()).toISOString(),
            source: SOURCE,
            results: parseOrganicResults(body),
        });
    };

    function remember(key: string, value: SearchResponse): SearchResponse {
        cache.set(key, { expires: now() + cacheTtlMs, value });
        if (cache.size > MAX_CACHE_ENTRIES) {
            const oldest = cache.keys().next().value;
            if (oldest !== undefined) cache.delete(oldest);
        }
        return value;
    }
}
