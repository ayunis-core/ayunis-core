import { Injectable, Logger } from '@nestjs/common';
import { InternetSearchHandler } from 'src/domain/retrievers/internet-search-retrievers/application/ports/internet-search.handler.port';
import { InternetSearchResult } from 'src/domain/retrievers/internet-search-retrievers/domain/internet-search-result.entity';
import { ConfigService } from '@nestjs/config';
import { InternetSearchResultType } from 'src/domain/retrievers/internet-search-retrievers/domain/value-objects/internet-search-result-type.enum';
import { searchRequestSignal } from './search-request-signal';

type BraveSearchResult = {
  news?: {
    results: Array<{
      title: string;
      url: string;
      description: string;
      page_age: string; // ISO 8601 datetime string
      extra_snippets?: string[] | null;
    }>;
  };
  web?: {
    results: Array<{
      title: string;
      url: string;
      description: string;
      extra_snippets?: string[] | null;
    }>;
  };
};

type BraveSearchErrorResult = {
  error: {
    code: string;
    detail: string;
  };
};

// Brave rejects longer queries with a 422.
const MAX_QUERY_LENGTH = 600;

@Injectable()
export class BraveInternetSearchHandler implements InternetSearchHandler {
  private readonly logger = new Logger(BraveInternetSearchHandler.name);

  constructor(private readonly configService: ConfigService) {}

  async search(
    query: string,
    signal?: AbortSignal,
    allowedDomains?: readonly string[],
  ): Promise<InternetSearchResult[]> {
    this.logger.debug({ input: query }, 'Using Brave internet search handler');
    try {
      const [url, init] = this.buildRequest(
        restrictToDomains(query, allowedDomains),
      );
      const response = await fetch(url, {
        ...init,
        signal: searchRequestSignal(signal),
      });
      const data = (await response.json()) as
        BraveSearchResult | BraveSearchErrorResult;
      if ('error' in data) {
        this.logger.error({ response: data.error }, 'Brave search error');
        throw new Error(data.error.detail);
      }
      const results = this.mapResults(data);
      this.logger.debug(
        { resultCount: results.length },
        'Processed search results',
      );
      return results;
    } catch (error) {
      this.logger.error({ err: error as Error }, 'Error searching web');
      throw error;
    }
  }

  private buildRequest(query: string): [string, RequestInit] {
    const braveSearchUrl = this.configService.get<string>(
      'internetSearch.brave.url',
    );
    const braveSearchApiKey = this.configService.get<string>(
      'internetSearch.brave.apiKey',
    );
    if (!braveSearchUrl || !braveSearchApiKey) {
      throw new Error('Brave search URL or API key is not configured');
    }

    const urlFriendlyQuery = encodeURIComponent(query);
    const headers = {
      'x-subscription-token': braveSearchApiKey,
      Accept: 'application/json',
    };
    // Extra snippets often answer the question directly, sparing the model a
    // website_content turn; Brave includes them in the regular search price.
    return [
      `${braveSearchUrl}?q=${urlFriendlyQuery}&extra_snippets=true`,
      { headers },
    ];
  }

  /** Top 5 web and top 5 news hits, skipping entries with missing fields. */
  private mapResults(data: BraveSearchResult): InternetSearchResult[] {
    const webResults =
      data.web?.results.map((result) => {
        if (result.title && result.url && result.description) {
          return new InternetSearchResult({
            type: InternetSearchResultType.WEB,
            title: result.title,
            url: result.url,
            description: result.description,
            extraSnippets: result.extra_snippets ?? undefined,
          });
        }
        return null;
      }) ?? [];
    const newsResults =
      data.news?.results.map((result) => {
        if (result.title && result.url && result.description) {
          return new InternetSearchResult({
            type: InternetSearchResultType.NEWS,
            title: result.title,
            url: result.url,
            description: result.description,
            pageAge: result.page_age,
            extraSnippets: result.extra_snippets ?? undefined,
          });
        }
        return null;
      }) ?? [];
    return [...webResults.slice(0, 5), ...newsResults.slice(0, 5)].filter(
      (result) => result !== null,
    );
  }
}

/**
 * Brave documents `site:` for a domain and its subdomains, and `OR` to combine
 * several (search-operators reference). The caller filters the results either
 * way, so a restriction too long for Brave is left out rather than failing.
 */
function restrictToDomains(
  query: string,
  allowedDomains: readonly string[] | undefined,
): string {
  if (!allowedDomains?.length) return query;
  const sites = allowedDomains.map((domain) => `site:${domain}`).join(' OR ');
  const restricted = `${query} ${sites}`;
  return restricted.length <= MAX_QUERY_LENGTH ? restricted : query;
}
