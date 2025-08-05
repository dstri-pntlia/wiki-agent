export interface WikiPage {
  title: string;
  content: string;
  url: string;
  lastUpdated?: string;
}

export interface SearchResult {
  query: string;
  results: WikiPage[];
  timestamp: number;
}

export interface AgentResponse {
  answer: string;
  sources: WikiPage[];
  format: 'markdown' | 'json';
}