import { createServer } from 'node:http';
import { createApp } from './server.ts';
import { createSerpApiSearch } from './serpapi.ts';

try {
  process.loadEnvFile();
} catch {
}

const apiKey = process.env.SERPAPI_KEY?.trim();
const port = Number(process.env.PORT ?? 3000);

if (!apiKey) console.warn('SERPAPI_KEY není nastavený: vyhledávání vrátí chybu 503.');

const app = createApp({ search: apiKey ? createSerpApiSearch({ apiKey }) : null });
createServer(app).listen(port, () => {
  console.log(`Běží na http://localhost:${port}`);
});
