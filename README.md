# Výsledky Google – export

Webová stránka s jedním inputem. Zadáte klíčové slovo a dostanete **přirozené (neplacené) výsledky z 1. strany google.cz**, které si stáhnete jako **JSON** nebo **CSV**.

Praktický test pro INIZIO, Artem Yurkiv.

**Online:** https://google-vysledky-7viy.onrender.com (bezplatný hosting se po nečinnosti uspává, první načtení může trvat až minutu).

## Jak to funguje

```
prohlížeč ──► GET /api/search?q=…            ──► SerpAPI (Google, google.cz, cs)
          ◄── JSON pro zobrazení              ◄── surová odpověď
          ──► GET /api/search?q=…&format=csv&download=1  (soubor ke stažení)
```

1. `public/index.html` + `app.js`: formulář s jedním inputem. Výsledky vypisuje přes `textContent`, takže HTML z cizích webů se nikdy nevykoná.
2. `src/server.ts`: HTTP server bez frameworku (`node:http`). Ověří dotaz, zavolá vyhledávání a vrátí JSON nebo CSV. Statické soubory obsluhuje jen z pevného seznamu (žádná cesta z URL nejde na disk).
3. `src/serpapi.ts`: dotaz na SerpAPI (`google_domain=google.cz`, `gl=cz`, `hl=cs`), 10min cache v paměti, chyby převádí na srozumitelné hlášky.
4. `src/parse.ts`: z odpovědi vezme jen `organic_results`. Reklamy, mapa a „Lidé se také ptají“ jsou v jiných klíčích, takže se do výstupu nedostanou. Neúplné položky přeskočí.
5. `src/export.ts`: JSON a CSV (RFC 4180, s UTF-8 BOM, aby Excel ukázal diakritiku).

### Proč SerpAPI a ne přímé stahování Google

Google stránku s výsledky vrací serveru jen pár krát, pak ukáže CAPTCHA a blokuje IP (z cloudu skoro hned). HTML Google se navíc často mění. Pro aplikaci, kterou si máte vyzkoušet online, je spolehlivější SERP API, které vrací stejnou 1. stranu jako strukturovaná data. Logika parsování je oddělená (`parse.ts`), takže zdroj jde vyměnit bez zásahu do zbytku.

### Formát výstupu

```json
{
  "query": "kavárna praha",
  "searchedAt": "2026-12-20T12:00:00.000Z",
  "source": "google.cz, 1. strana, přirozené výsledky (SerpAPI)",
  "results": [
    { "position": 1, "title": "…", "url": "https://…", "displayedUrl": "…", "snippet": "…" }
  ]
}
```

CSV má sloupce `position,title,url,displayedUrl,snippet`.

## Spuštění lokálně

Potřebujete Node.js 24+ (TypeScript spouští přímo, bez build kroku) a bezplatný klíč z [serpapi.com](https://serpapi.com).

```bash
cp .env.example .env     # do .env vložte SERPAPI_KEY=…
npm start                # http://localhost:3000
```

Aplikace nemá žádné runtime závislosti. `npm install` je potřeba jen pro kontrolu typů (`npm run typecheck`).

## Testy

```bash
npm test
```

27 unit testů (`node:test`), bez sítě a bez API klíče:

| Soubor | Co ověřuje |
|---|---|
| `test/parse.test.ts` | jen přirozené výsledky (bez reklam), správné mapování polí, řazení, chybějící úryvek, rozbité položky |
| `test/export.test.ts` | JSON beze ztráty dat, CSV s uvozovkami, čárkami a novými řádky, BOM, název souboru |
| `test/serpapi.test.ts` | správné parametry dotazu (google.cz, čeština), cache, „nic nenalezeno“, chyba API, výpadek sítě |
| `test/server.test.ts` | stránka s jedním inputem, JSON, CSV ke stažení, validace vstupu (400), chyba API (502), chybějící klíč (503), 404 |

Odpovědi SerpAPI v testech nahrazuje připravený vzorek `test/fixtures/serpapi-kavarna-praha.json` (obsahuje i reklamu a další bloky, které se do výsledků dostat nesmí).

## Docker (lokální vývoj)

```bash
docker compose up                      # http://localhost:3000, restart při změně src/ a public/
docker compose run --rm test           # testy ve stejné verzi Node
```

Klíč se načte z `.env`.

## Nasazení

Aplikace běží na libovolném hostingu s Node 24 nebo Dockerem. Stačí nastavit proměnnou `SERPAPI_KEY`. Hosting sám nastaví `PORT`. Health check je na `/health`.

Příklad, Render.com: New → Web Service → repozitář → Runtime **Docker** → Environment: `SERPAPI_KEY` → Deploy.

## Struktura

```
src/        index.ts (start), server.ts (HTTP), serpapi.ts (vyhledávání), parse.ts, export.ts, query.ts, types.ts
public/     index.html, app.js, style.css
test/       unit testy + vzorová odpověď SerpAPI
Dockerfile, compose.yaml
```
