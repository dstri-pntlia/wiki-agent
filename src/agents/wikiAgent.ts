import { WikiService } from '../services/wikiService';
import { GeminiService } from '../services/geminiService';
import type { AgentResponse, WikiPage } from '../types/types';
import { logger } from '../utils/logger';

export class WikiAgent {
  private wikiService: WikiService;
  private geminiService: GeminiService;

  constructor(geminiApiKey: string) {
    this.wikiService = new WikiService();
    this.geminiService = new GeminiService(geminiApiKey);
  }

  public async query(
    userQuery: string,
    format: 'markdown' | 'json' = 'markdown'
  ): Promise<AgentResponse> {
    try {

      const searchResults = await this.wikiService.search(userQuery);

      const pages = await this.fetchRelevantPages(userQuery, searchResults);

      if (pages.length === 0) {
        return {
          answer: `I couldn't find detailed information about "${userQuery}" in the Ambisius Wiki.`,
          sources: [],
          format,
        };
      }

      const chainedPages = await this.performChainedReasoning(userQuery, pages);

      const allPages = [...pages, ...chainedPages];

      const answer = await this.geminiService.generateResponse(userQuery, allPages, format);

      return {
        answer,
        sources: allPages,
        format,
      };
    } catch (error) {
      logger.error(`Error processing query: ${error}`);
      throw new Error('Failed to process your query');
    }
  }

  private async fetchRelevantPages(userQuery: string, searchResults: { results: WikiPage[] }): Promise<WikiPage[]> {
    const rawKeywords = userQuery.toLowerCase().match(/\b[\w]+\b/g) || [];

    const pagesToFetch = searchResults.results
      .map(p => {
        const title = p.title.toLowerCase();
        const matchCount = rawKeywords.filter(k => title.includes(k)).length;
        return { page: p, score: matchCount };
      })
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .map(item => item.page);

    const pages: WikiPage[] = [];

    for (const page of pagesToFetch) {
      try {
        const fullPage = await this.wikiService.getPageContent(page.url);
        pages.push(fullPage);
      } catch (err) {
        logger.warn(`Failed to fetch ${page.url}: ${err}`);
      }
    }

    return pages;
  }

  private async performChainedReasoning(
  userQuery: string,
  pages: WikiPage[]
): Promise<WikiPage[]> {
  const followUpQuery = await this.geminiService.extractFollowUpQuery(userQuery, pages);
  if (!followUpQuery) return [];

  logger.info(`LLM suggested follow-up query: ${followUpQuery}`);
  const searchResults = await this.wikiService.search(followUpQuery);
  return await this.fetchRelevantPages(followUpQuery, searchResults);
}

}
