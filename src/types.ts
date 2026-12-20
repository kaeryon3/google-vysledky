/** One organic (non-paid) result from the first page of Google. */
export interface SearchResult {
  position: number;
  title: string;
  url: string;
  displayedUrl: string;
  snippet: string;
}

/** What the app returns and what the user can download. */
export interface SearchResponse {
  query: string;
  searchedAt: string;
  source: string;
  results: SearchResult[];
}

export type SearchFn = (query: string) => Promise<SearchResponse>;
