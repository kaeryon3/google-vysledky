import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { createSerpApiSearch, SearchError } from '../src/serpapi.ts';

const fixtureText = readFileSync(new URL('./fixtures/serpapi-kavarna-praha.json', import.meta.url), 'utf8');

/** Fake fetch: records the requested URLs and answers with a prepared body. */
function fakeFetch(body: string, status = 200) {
  const calls: URL[] = [];
  const fn = (async (input: string | URL | Request) => {
    calls.push(new URL(String(input)));
    return new Response(body, { status, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;
  return { fn, calls };
}

describe('createSerpApiSearch', () => {
  it('zeptá se na google.cz v češtině a vrátí přirozené výsledky', async () => {
    const { fn, calls } = fakeFetch(fixtureText);
    const search = createSerpApiSearch({ apiKey: 'test-key', fetchFn: fn, now: () => Date.UTC(2026, 11, 20) });

    const result = await search('kavárna praha');

    const [request] = calls;
    assert.ok(request, 'API se musí zavolat');
    const params = request.searchParams;
    assert.equal(request.origin + request.pathname, 'https://serpapi.com/search.json');
    assert.equal(params.get('engine'), 'google');
    assert.equal(params.get('q'), 'kavárna praha');
    assert.equal(params.get('google_domain'), 'google.cz');
    assert.equal(params.get('hl'), 'cs');
    assert.equal(result.query, 'kavárna praha');
    assert.equal(result.searchedAt, '2026-12-20T00:00:00.000Z');
    assert.equal(result.results.length, 4);
  });

  it('stejný dotaz vezme z cache a API nevolá znovu', async () => {
    const { fn, calls } = fakeFetch(fixtureText);
    const search = createSerpApiSearch({ apiKey: 'k', fetchFn: fn });
    await search('kavárna praha');
    await search('Kavárna Praha');
    assert.equal(calls.length, 1);
  });

  it('po vypršení cache se zeptá znovu', async () => {
    const { fn, calls } = fakeFetch(fixtureText);
    let clock = 0;
    const search = createSerpApiSearch({ apiKey: 'k', fetchFn: fn, cacheTtlMs: 1000, now: () => clock });
    await search('káva');
    clock = 1001;
    await search('káva');
    assert.equal(calls.length, 2);
  });

  it('když Google nic nenašel, vrátí prázdný seznam místo chyby', async () => {
    const { fn } = fakeFetch(JSON.stringify({ error: "Google hasn't returned any results for this query." }));
    const result = await createSerpApiSearch({ apiKey: 'k', fetchFn: fn })('xqzjwv');
    assert.deepEqual(result.results, []);
  });

  it('chybu API (např. špatný klíč) převede na SearchError', async () => {
    const { fn } = fakeFetch(JSON.stringify({ error: 'Invalid API key.' }), 401);
    await assert.rejects(createSerpApiSearch({ apiKey: 'spatny', fetchFn: fn })('káva'), (err) => {
      assert.ok(err instanceof SearchError);
      assert.match(err.message, /Invalid API key/);
      return true;
    });
  });

  it('výpadek sítě převede na SearchError', async () => {
    const failing = (async () => {
      throw new TypeError('fetch failed');
    }) as typeof fetch;
    await assert.rejects(createSerpApiSearch({ apiKey: 'k', fetchFn: failing })('káva'), SearchError);
  });
});
