import { isSameSite, pageKeyOf, siteOf } from './crawl-scope';
import { isPdfLink, pdfFileName, type PdfLink } from './pdf-link';
import { UrlCrawlPage } from './url-crawl-result.entity';
import { UrlCrawlConstants } from './url-crawl.constants';
import type { UrlRetrieverResult } from './url-retriever-result.entity';

/** What the crawl keeps of a fetched page until its wave is recorded. */
export interface FetchedPage {
  page: UrlCrawlPage;
  /** Same-site links not visited yet; none when the crawl goes no deeper. */
  links: string[];
  pdfLinks: PdfLink[];
}

/**
 * Decides what a breadth-first crawl keeps and which links it fetches next:
 * same-site pages, each once, up to the page and PDF caps.
 */
export class CrawlFrontier {
  readonly pages: UrlCrawlPage[] = [];
  private readonly pdfs = new Map<string, PdfLink>();
  private readonly site: string;
  private readonly visited: Set<string>;
  private readonly maxPages: number;
  private readonly maxPdfs: number;

  /**
   * `rootUrl` is the URL the root page was served from. Links and stored
   * pages are keyed to it, so with the requested URL a redirected root would
   * lose its same-site links and be fetched again.
   */
  constructor(rootUrl: string, liftCaps: boolean) {
    this.site = siteOf(rootUrl);
    this.visited = new Set([pageKeyOf(rootUrl)]);
    this.maxPages = liftCaps ? Infinity : UrlCrawlConstants.MAX_PAGES;
    this.maxPdfs = liftCaps ? Infinity : UrlCrawlConstants.MAX_PDFS;
  }

  get pdfLinks(): PdfLink[] {
    return [...this.pdfs.values()];
  }

  /** Reduces a fetched page to its digest and the links that still matter. */
  reduce(result: UrlRetrieverResult, followLinks: boolean): FetchedPage {
    return {
      page: UrlCrawlPage.of(result.url, result.content, result.websiteTitle),
      links: followLinks ? this.followableLinks(result) : [],
      pdfLinks: [
        ...result.pdfLinks,
        ...result.links
          .filter(isPdfLink)
          .map((url) => ({ url, name: pdfFileName(url) })),
      ],
    };
  }

  /** Records the pages of a wave and returns the links of the next one. */
  advance(wave: FetchedPage[]): string[] {
    for (const fetched of wave) this.recordPdfs(fetched);
    this.recordPages(wave);
    // Budgeted only once the whole wave is recorded; otherwise links picked
    // early would reserve capacity that later pages of the wave overrun.
    const next: string[] = [];
    for (const { links } of wave) {
      const remaining = this.maxPages - this.pages.length - next.length;
      if (remaining <= 0) break;
      next.push(...this.selectLinks(links, remaining));
    }
    return next;
  }

  // Only narrows what selectLinks sees later: a link visited by now stays
  // visited, so the next wave is the same as if every link had been kept.
  private followableLinks(result: UrlRetrieverResult): string[] {
    return result.links.filter(
      (link) =>
        !isPdfLink(link) &&
        !result.pdfLinks.some((pdf) => pdf.url === link) &&
        isSameSite(this.site, link) &&
        !this.visited.has(pageKeyOf(link)),
    );
  }

  /**
   * Pages are stored under the URL they were served from, but only the linked
   * URL was marked visited. Comparing by the served URL keeps two links that
   * redirect to one page from storing it twice, and marking it visited keeps
   * later waves from selecting it again.
   */
  private recordPages(wave: FetchedPage[]): void {
    const stored = new Set(this.pages.map((page) => pageKeyOf(page.url)));
    for (const { page } of wave) {
      const key = pageKeyOf(page.url);
      if (stored.has(key)) continue;
      stored.add(key);
      this.visited.add(key);
      this.pages.push(page);
    }
  }

  private recordPdfs(fetched: FetchedPage): void {
    for (const link of fetched.pdfLinks) {
      if (this.pdfs.size >= this.maxPdfs) break;
      const parsed = new URL(link.url);
      parsed.hash = '';
      if (!['http:', 'https:'].includes(parsed.protocol)) continue;
      const url = parsed.toString();
      if (!this.pdfs.has(url)) this.pdfs.set(url, { ...link, url });
    }
  }

  /** Selected links count as visited, so no later wave fetches them again. */
  private selectLinks(links: string[], limit: number): string[] {
    const selected: string[] = [];
    for (const link of links) {
      if (selected.length >= limit) break;
      const key = pageKeyOf(link);
      if (this.visited.has(key)) continue;
      this.visited.add(key);
      selected.push(link);
    }
    return selected;
  }
}
