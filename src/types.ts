export interface SearchResult {
  position: number;
  title: string;
  url: string;
  displayedUrl: string;
  snippet: string;
}
export interface SearchResponse {
  query: string;
  searchedAt: string;
  source: string;
  results: SearchResult[];
}

export type SearchFn = (query: string) => Promise<SearchResponse>;
