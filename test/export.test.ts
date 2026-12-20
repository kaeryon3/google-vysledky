import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { exportFileName, toCsv, toJson } from '../src/export.ts';
import type { SearchResponse } from '../src/types.ts';

const response: SearchResponse = {
  query: 'kavárna praha',
  searchedAt: '2026-12-20T12:00:00.000Z',
  source: 'google.cz',
  results: [
    { position: 1, title: 'Kavárna "U Zrnka", Praha 2', url: 'https://uzrnka.example/', displayedUrl: 'uzrnka.example', snippet: 'Káva, dorty' },
    { position: 2, title: 'Seznam\nkaváren', url: 'https://mapa.example/?a=1&b=2', displayedUrl: 'mapa.example', snippet: '' },
  ],
};

describe('toJson', () => {
  it('vytvoří platný JSON se stejnými daty', () => {
    assert.deepEqual(JSON.parse(toJson(response)), response);
  });
});

describe('toCsv', () => {
  const csv = toCsv(response);
  const lines = csv.replace(/^\uFEFF/, '').split('\r\n');

  it('začíná BOM, aby Excel správně zobrazil diakritiku', () => {
    assert.ok(csv.startsWith('\uFEFF'));
  });

  it('má hlavičku a jeden řádek na výsledek', () => {
    assert.equal(lines[0], 'position,title,url,displayedUrl,snippet');
    assert.equal(lines[1], '1,"Kavárna ""U Zrnka"", Praha 2",https://uzrnka.example/,uzrnka.example,"Káva, dorty"');
  });

  it('uzavře do uvozovek buňku s novým řádkem', () => {
    assert.ok(csv.includes('2,"Seznam\nkaváren",https://mapa.example/?a=1&b=2,mapa.example,\r\n'));
  });

  it('bez výsledků obsahuje jen hlavičku', () => {
    assert.equal(toCsv({ ...response, results: [] }), '\uFEFFposition,title,url,displayedUrl,snippet\r\n');
  });
});

describe('exportFileName', () => {
  const date = new Date('2026-12-20T12:00:00Z');

  it('odstraní diakritiku a zvláštní znaky', () => {
    assert.equal(exportFileName('Kavárna Praha 2!', 'csv', date), 'google-kavarna-praha-2-2026-12-20.csv');
  });

  it('pro dotaz bez písmen použije náhradní název', () => {
    assert.equal(exportFileName('???', 'json', date), 'google-vysledky-2026-12-20.json');
  });
});
