import axios, { AxiosInstance } from 'axios';
import type { WikiPage, SearchResult } from '../types/types';
import { logger } from '../utils/logger';
import { cache } from '../utils/cache';
import puppeteer from 'puppeteer';
import * as cheerio from 'cheerio';

export class WikiService {
  private axiosInstance: AxiosInstance;
  private baseUrl: string = 'https://wiki.ambisius.com';

  constructor() {
    this.axiosInstance = axios.create({
      baseURL: this.baseUrl,
      timeout: 5000,
      headers: {
        'User-Agent': 'AmbisiusWikiAgent/1.0',
      },
    });
  }

  public async search(query: string): Promise<SearchResult> {
  const cacheKey = `search:${query}`;
  const cached = cache.get<SearchResult>(cacheKey);

  if (cached) {
    logger.info(`Using cached results for query: ${query}`);
    return cached;
  }

  try {
    const browser = await puppeteer.launch({ headless: true });
    const page = await browser.newPage();
    const searchUrl = `${this.baseUrl}/find/${encodeURIComponent(query)}`;

    await page.goto(searchUrl, { waitUntil: 'networkidle2' });

    const links = await page.$$eval('a[href^="/"]', anchors => {
      return anchors
        .filter(a => a.textContent) // filter sesuai kategori target
        .map(a => ({
          title: a.textContent?.trim() ?? 'Untitled',
          url: a.getAttribute('href') ?? '#',
        }));
    });

    await browser.close();

    const results: WikiPage[] = links.map(link => ({
      title: link.title,
      url: `${this.baseUrl}${link.url}`,
      content: '',
    }));

    const searchResult: SearchResult = {
      query,
      results,
      timestamp: Date.now(),
    };

    cache.set(cacheKey, searchResult, 3600); 
    return searchResult;
  } catch (error) {
    logger.error(`Error searching wiki with Puppeteer: ${error}`);
    throw new Error('Failed to search Ambisius Wiki using Puppeteer');
  }
}

  public async getPageContent(url: string): Promise<WikiPage> {
    const cacheKey = `page:${url}`;
    const cached = cache.get<WikiPage>(cacheKey);

    if (cached) {
      logger.info(`Using cached page content for: ${url}`);
      return cached;
    }

    try {
      const response = await this.axiosInstance.get(url);

      const page = this.parsePageContent(response.data, url);

      cache.set(cacheKey, page, 86400);
      return page;
    } catch (error) {
      logger.error(`Error fetching page content: ${error}`);
      throw new Error(`Failed to fetch page content from ${url}`);
    }
  }

  private parsePageContent(html: string, url: string): WikiPage {
  const $ = cheerio.load(html);

  const title = $('h1').first().text().trim() || 'Untitled';

  const content =
    $('.page-content, .content, main, article, section')
      .map((_, el) => $(el).text())
      .get()
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim() || 'No content found';

  return {
    title,
    url,
    content,
  };
}
}