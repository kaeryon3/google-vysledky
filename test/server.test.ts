import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/server.ts';
import { SearchError } from '../src/serpapi.ts';
import type { SearchFn } from '../src/types.ts';

const fakeSearch: SearchFn = async (query) => {
  if (query === 'výpadek') throw new SearchError('Vyhledávací API vrátilo chybu: HTTP 500');
  return {
    query,
    searchedAt: '2026-12-20T12:00:00.000Z',
    source: 'test',
    results: [{ position: 1, title: 'Titulek', url: 'https://a.example/', displayedUrl: 'a.example', snippet: 'Úryvek' }],
  };
};

/** Starts the real HTTP handler on a random port with a fake search. */
async function start(search: SearchFn | null) {
  const server = createServer(createApp({ search, now: () => new Date('2026-12-20T12:00:00Z') }));
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const { port } = server.address() as AddressInfo;
  return { server, base: `http://127.0.0.1:${port}` };
}

describe('HTTP server', () => {
  let server: Awaited<ReturnType<typeof start>>['server'];
  let base: string;

  before(async () => ({ server, base } = await start(fakeSearch)));
  after(() => server.close());

  it('na / vrátí stránku s jedním inputem', async () => {
    const res = await fetch(`${base}/`);
    const html = await res.text();
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') ?? '', /text\/html/);
    assert.equal(html.match(/<input/g)?.length, 1);
  });

  it('/api/search vrátí výsledky jako JSON', async () => {
    const res = await fetch(`${base}/api/search?q=${encodeURIComponent('káva')}`);
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.query, 'káva');
    assert.equal(body.results[0].url, 'https://a.example/');
  });

  it('format=csv&download=1 vrátí CSV ke stažení', async () => {
    const res = await fetch(`${base}/api/search?q=káva&format=csv&download=1`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') ?? '', /text\/csv/);
    assert.equal(res.headers.get('content-disposition'), 'attachment; filename="google-kava-2026-12-20.csv"');
    // res.text() would silently drop the BOM, so check the raw bytes.
    const bytes = Buffer.from(await res.arrayBuffer());
    assert.deepEqual([...bytes.subarray(0, 3)], [0xef, 0xbb, 0xbf], 'CSV musí začínat UTF-8 BOM');
    assert.match(bytes.subarray(3).toString('utf8'), /^position,title,url,displayedUrl,snippet\r\n1,Titulek,/);
  });

  it('prázdný dotaz odmítne s 400', async () => {
    const res = await fetch(`${base}/api/search?q=%20%20`);
    assert.equal(res.status, 400);
  });

  it('neznámý formát odmítne s 400', async () => {
    const res = await fetch(`${base}/api/search?q=káva&format=xml`);
    assert.equal(res.status, 400);
  });

  it('chybu vyhledávání vrátí jako 502 s popisem', async () => {
    const res = await fetch(`${base}/api/search?q=${encodeURIComponent('výpadek')}`);
    assert.equal(res.status, 502);
    assert.match((await res.json()).error, /HTTP 500/);
  });

  it('neznámou cestu vrátí 404 a na soubory mimo public nepustí', async () => {
    assert.equal((await fetch(`${base}/neexistuje`)).status, 404);
    assert.equal((await fetch(`${base}/../package.json`)).status, 404);
  });
});

describe('HTTP server bez API klíče', () => {
  it('vyhledávání vrátí 503 s vysvětlením', async () => {
    const { server, base } = await start(null);
    try {
      const res = await fetch(`${base}/api/search?q=káva`);
      assert.equal(res.status, 503);
      assert.match((await res.json()).error, /SERPAPI_KEY/);
    } finally {
      server.close();
    }
  });
});
