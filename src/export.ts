import type { SearchResponse, SearchResult } from './types.ts';

export type ExportFormat = 'json' | 'csv';

export function toJson(response: SearchResponse): string {
  return JSON.stringify(response, null, 2);
}

const CSV_COLUMNS: (keyof SearchResult)[] = ['position', 'title', 'url', 'displayedUrl', 'snippet'];

/** RFC 4180 CSV with a UTF-8 BOM, so Excel shows Czech diacritics correctly. */
export function toCsv(response: SearchResponse): string {
  const lines = [CSV_COLUMNS.join(',')];
  for (const result of response.results) {
    lines.push(CSV_COLUMNS.map((column) => csvCell(String(result[column]))).join(','));
  }
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

function csvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** e.g. "google-kava-praha-2026-12-20.csv" */
export function exportFileName(query: string, format: ExportFormat, date: Date): string {
  const slug =
    query
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 50)
      .replace(/-+$/, '') || 'vysledky';
  return `google-${slug}-${date.toISOString().slice(0, 10)}.${format}`;
}
