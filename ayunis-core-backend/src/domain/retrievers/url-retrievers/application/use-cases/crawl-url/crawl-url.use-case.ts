import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import {
  UnexpectedUrlRetrieverError,
  UrlRetrieverHttpError,
} from 'src/domain/retrievers/url-retrievers/application/url-retriever.errors';
import {
  CrawlFrontier,
  type FetchedPage,
} from 'src/domain/retrievers/url-retrievers/domain/crawl-frontier';
import { clampCrawlDepth } from 'src/domain/retrievers/url-retrievers/domain/crawl-scope';
import type { PdfLink } from 'src/domain/retrievers/url-retrievers/domain/pdf-link';
import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import pLimit from 'p-limit';
import { RetrieveUrlUseCase } from 'src/domain/retrievers/url-retrievers/application/use-cases/retrieve-url/retrieve-url.use-case';
import { RetrieveUrlCommand } from 'src/domain/retrievers/url-retrievers/application/use-cases/retrieve-url/retrieve-url.command';
import { GetPdfVersionUseCase } from 'src/domain/retrievers/url-retrievers/application/use-cases/get-pdf-version/get-pdf-version.use-case';
import { GetPdfVersionCommand } from 'src/domain/retrievers/url-retrievers/application/use-cases/get-pdf-version/get-pdf-version.command';
import { UrlRetrieverResult } from 'src/domain/retrievers/url-retrievers/domain/url-retriever-result.entity';
import {
  UrlCrawlFailure,
  UrlCrawlResult,
} from 'src/domain/retrievers/url-retrievers/domain/url-crawl-result.entity';
import type { UrlCrawlPdf } from 'src/domain/retrievers/url-retrievers/domain/url-crawl-result.entity';
import { UrlCrawlConstants } from 'src/domain/retrievers/url-retrievers/domain/url-crawl.constants';
import { CrawlUrlCommand } from './crawl-url.command';
import { crawlFailureKindOf } from 'src/domain/retrievers/url-retrievers/application/util/crawl-failure-kind.util';
import { ApplicationError } from 'src/common/errors/base.error';
import { OcrPriority } from 'src/domain/retrievers/file-retrievers/domain/value-objects/ocr-priority.enum';

type SkippedSubject = 'page' | 'PDF';

// A crawl reads a website for a knowledge base; nobody waits for it in a chat.
function backgroundRetrieval(url: string, orgId: UUID): RetrieveUrlCommand {
  return new RetrieveUrlCommand(
    url,
    orgId,
    undefined,
    'existing',
    undefined,
    OcrPriority.BACKGROUND,
  );
}

interface CrawlState {
  orgId: UUID;
  frontier: CrawlFrontier;
  failures: UrlCrawlFailure[];
  skipped: Record<SkippedSubject, number>;
}

/**
 * Crawls a root URL breadth-first, following same-site links up to a bounded
 * depth and, unless the caller lifts them, page and PDF caps. The root page
 * must be retrievable; child pages that fail are skipped and, when the failure
 * is transient or the page is gone, reported in the result's failures.
 *
 * A fetched page is reduced at once to a digest of its text and the links
 * that still matter, so a crawl without caps holds neither the text nor the
 * navigation of every page of a website.
 */
@Injectable()
export class CrawlUrlUseCase {
  private readonly logger = new Logger(CrawlUrlUseCase.name);

  constructor(
    private readonly retrieveUrlUseCase: RetrieveUrlUseCase,
    private readonly getPdfVersionUseCase: GetPdfVersionUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedUrlRetrieverError)
  async execute(command: CrawlUrlCommand): Promise<UrlCrawlResult> {
    const startedAt = Date.now();
    const maxDepth = clampCrawlDepth(command.maxDepth);
    this.logger.debug({ url: command.url, maxDepth }, 'Crawling URL');

    // Root failure aborts the whole crawl (error propagates to caller).
    const rootResult = await this.retrieveUrlUseCase.execute(
      backgroundRetrieval(command.url, command.orgId),
    );

    const frontier = new CrawlFrontier(
      rootResult.url,
      command.options.liftCaps === true,
    );
    const state: CrawlState = {
      orgId: command.orgId,
      frontier,
      failures: [],
      skipped: { page: 0, PDF: 0 },
    };
    let links = frontier.advance([frontier.reduce(rootResult, maxDepth >= 1)]);
    for (let depth = 1; depth <= maxDepth && links.length > 0; depth++) {
      links = frontier.advance(
        await this.fetchConcurrently(links, state, depth < maxDepth),
      );
    }

    const pdfLinks = command.options.resolvePdfVersions
      ? await this.resolvePdfVersions(state)
      : frontier.pdfLinks;

    this.logger.log(
      {
        url: this.redactUrl(command.url),
        pageCount: frontier.pages.length,
        skippedPageCount: state.skipped.page,
        pdfCount: pdfLinks.length,
        skippedPdfCount: state.skipped.PDF,
        durationMs: Date.now() - startedAt,
      },
      'URL crawl completed',
    );
    return new UrlCrawlResult(frontier.pages, pdfLinks, state.failures);
  }

  private async fetchConcurrently(
    urls: string[],
    state: CrawlState,
    followLinks: boolean,
  ): Promise<FetchedPage[]> {
    const limit = pLimit(UrlCrawlConstants.FETCH_CONCURRENCY);
    const fetched = await Promise.all(
      urls.map((url) =>
        limit(() => this.retrievePage(url, state, followLinks)),
      ),
    );
    return fetched.filter((page): page is FetchedPage => page !== null);
  }

  private async retrievePage(
    url: string,
    state: CrawlState,
    followLinks: boolean,
  ): Promise<FetchedPage | null> {
    let result: UrlRetrieverResult;
    try {
      result = await this.retrieveUrlUseCase.execute(
        backgroundRetrieval(url, state.orgId),
      );
    } catch (error) {
      this.recordFailure(url, error, state, 'page');
      return null;
    }
    return state.frontier.reduce(result, followLinks);
  }

  private async resolvePdfVersions(state: CrawlState): Promise<UrlCrawlPdf[]> {
    const limit = pLimit(UrlCrawlConstants.FETCH_CONCURRENCY);
    const resolved = await Promise.all(
      state.frontier.pdfLinks.map((pdf) =>
        limit(() => this.resolvePdfVersion(pdf, state)),
      ),
    );
    return resolved.filter((pdf): pdf is UrlCrawlPdf => pdf !== null);
  }

  private async resolvePdfVersion(
    pdf: PdfLink,
    state: CrawlState,
  ): Promise<UrlCrawlPdf | null> {
    try {
      const version = await this.getPdfVersionUseCase.execute(
        new GetPdfVersionCommand(pdf.url, state.orgId),
      );
      return { ...pdf, version };
    } catch (error) {
      this.recordFailure(pdf.url, error, state, 'PDF');
      return null;
    }
  }

  private recordFailure(
    url: string,
    error: unknown,
    state: CrawlState,
    subject: SkippedSubject,
  ): void {
    state.skipped[subject]++;
    // Both the URL and a downstream error message can carry signed query
    // tokens; log a redacted URL and a stable error code only, never the raw
    // URL query or error text, so secrets never reach centralized logs/AppSignal.
    this.logger.warn(
      {
        url: this.redactUrl(url),
        errorType: this.describeError(error),
        ...(error instanceof UrlRetrieverHttpError && {
          status: error.upstreamStatus,
        }),
      },
      `Skipping ${subject} during crawl`,
    );
    const kind = crawlFailureKindOf(error);
    if (kind) state.failures.push(new UrlCrawlFailure(url, kind));
  }

  /** Origin + path only — drops the query/fragment where signed tokens live. */
  private redactUrl(url: string): string {
    try {
      const parsed = new URL(url);
      return `${parsed.origin}${parsed.pathname}`;
    } catch {
      return '[unparseable url]';
    }
  }

  /**
   * A non-sensitive label for a skipped-page failure: a domain error's stable
   * code, otherwise the error's class name. The raw message is intentionally
   * never logged — it can embed a full URL with signed query tokens.
   */
  private describeError(error: unknown): string {
    if (error instanceof ApplicationError) return error.code;
    if (error instanceof Error) return error.name;
    return 'Unknown error';
  }
}
