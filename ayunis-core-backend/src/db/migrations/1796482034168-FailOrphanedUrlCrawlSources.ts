import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The url-crawl consumer is gone, so a URL source still waiting for its crawl
 * (an install upgrading from v2.89.0 or earlier) would stay processing for
 * good: its processingStartedAt is only set when a worker picks the job up,
 * which the stale-processing cleanup needs. Nothing else creates or processes
 * web-type sources, so every processing one is orphaned.
 */
export class FailOrphanedUrlCrawlSources1796482034168 implements MigrationInterface {
  name = 'FailOrphanedUrlCrawlSources1796482034168';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "sources"
       SET "status" = 'failed',
           "processingError" = 'URL crawl was not processed before the URL crawl pipeline was removed',
           "processingErrorCode" = 'PROCESSING_FAILED',
           "updatedAt" = now()
       WHERE "textType" = 'web' AND "status" = 'processing'`,
    );
  }

  public async down(): Promise<void> {
    // Nothing can crawl these sources any more, so restoring them to
    // processing would only make them hang again.
  }
}
