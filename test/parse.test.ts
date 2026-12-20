import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { parseOrganicResults } from '../src/parse.ts';

const fixture: unknown = JSON.parse(
  readFileSync(new URL('./fixtures/serpapi-kavarna-praha.json', import.meta.url), 'utf8'),
);

describe('parseOrganicResults', () => {
  it('vrací jen přirozené výsledky – bez reklam, mapy a otázek', () => {
    const results = parseOrganicResults(fixture);
    assert.equal(results.length, 4);
    const urls = results.map((r) => r.url);
    assert.ok(!urls.includes('https://reklama.example/kava'), 'reklama se nesmí dostat do výsledků');
    assert.ok(!urls.includes('https://otazky.example/kavarna'));
  });

  it('převede položku SerpAPI na náš formát', () => {
    const [first] = parseOrganicResults(fixture);
    assert.deepEqual(first, {
      position: 1,
      title: 'Kavárna "U Zrnka", Praha 2',
      url: 'https://uzrnka.example/',
      displayedUrl: 'uzrnka.example',
      snippet: 'Výběrová káva, domácí dorty, snídaně – otevřeno denně.',
    });
  });

  it('seřadí výsledky podle pozice na stránce', () => {
    const positions = parseOrganicResults(fixture).map((r) => r.position);
    assert.deepEqual(positions, [1, 2, 3, 5]);
  });

  it('chybějící úryvek nahradí prázdným textem a zobrazenou URL skutečnou URL', () => {
    const noSnippet = parseOrganicResults(fixture).find((r) => r.position === 3);
    assert.equal(noSnippet?.snippet, '');
    assert.equal(noSnippet?.displayedUrl, 'https://bez-uryvku.example/');
  });

  it('přeskočí položky bez odkazu nebo v nečekaném tvaru', () => {
    const titles = parseOrganicResults(fixture).map((r) => r.title);
    assert.ok(!titles.includes('Rozbitá položka bez odkazu'));
  });

  it('bez organic_results nebo s nesmyslným vstupem vrátí prázdné pole', () => {
    assert.deepEqual(parseOrganicResults({}), []);
    assert.deepEqual(parseOrganicResults(null), []);
    assert.deepEqual(parseOrganicResults({ organic_results: 'nic' }), []);
  });
});
