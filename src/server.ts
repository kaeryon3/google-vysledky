import { readFile } from 'node:fs/promises';
import type { IncomingMessage, RequestListener, ServerResponse } from 'node:http';
import { exportFileName, toCsv, toJson } from './export.ts';
import { validateQuery } from './query.ts';
import { SearchError } from './serpapi.ts';
import type { SearchFn } from './types.ts';

const PUBLIC_DIR = new URL('../public/', import.meta.url);

/** Only these files are served, so no path from the URL ever reaches the file system. */
const STATIC_FILES: Record<string, { file: string; type: string }> = {
  '/': { file: 'index.html', type: 'text/html; charset=utf-8' },
  '/app.js': { file: 'app.js', type: 'text/javascript; charset=utf-8' },
  '/style.css': { file: 'style.css', type: 'text/css; charset=utf-8' },
};

export interface AppDeps {
  /** null when the server has no API key configured. */
  search: SearchFn | null;
  now?: () => Date;
}

export function createApp({ search, now = () => new Date() }: AppDeps): RequestListener {
  return async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        return sendJson(res, 405, { error: 'Povolena je jen metoda GET.' });
      }
      if (url.pathname === '/health') return send(res, 200, 'text/plain; charset=utf-8', 'ok');
      if (url.pathname === '/api/search') return await handleSearch(url, res);

      const asset = STATIC_FILES[url.pathname];
      if (asset) return send(res, 200, asset.type, await readFile(new URL(asset.file, PUBLIC_DIR)));
      return sendJson(res, 404, { error: 'Stránka neexistuje.' });
    } catch (err) {
      console.error(err);
      return sendJson(res, 500, { error: 'Neočekávaná chyba serveru.' });
    }
  };

  async function handleSearch(url: URL, res: ServerResponse): Promise<void> {
    const check = validateQuery(url.searchParams.get('q'));
    if (!check.ok) return sendJson(res, 400, { error: check.error });

    const format = url.searchParams.get('format') ?? 'json';
    if (format !== 'json' && format !== 'csv') {
      return sendJson(res, 400, { error: 'Formát musí být json nebo csv.' });
    }
    if (search === null) {
      return sendJson(res, 503, { error: 'Server nemá nastavený klíč SERPAPI_KEY.' });
    }

    let result;
    try {
      result = await search(check.query);
    } catch (err) {
      if (err instanceof SearchError) return sendJson(res, 502, { error: err.message });
      throw err;
    }

    const headers: Record<string, string> = {};
    if (url.searchParams.get('download') === '1') {
      headers['Content-Disposition'] = `attachment; filename="${exportFileName(check.query, format, now())}"`;
    }
    if (format === 'csv') return send(res, 200, 'text/csv; charset=utf-8', toCsv(result), headers);
    return send(res, 200, 'application/json; charset=utf-8', toJson(result), headers);
  }
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  send(res, status, 'application/json; charset=utf-8', JSON.stringify(body));
}

function send(
  res: ServerResponse<IncomingMessage>,
  status: number,
  type: string,
  body: string | Buffer,
  headers: Record<string, string> = {},
): void {
  res.writeHead(status, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', ...headers });
  res.end(body);
}
