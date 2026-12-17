import type { MigrationInterface, QueryRunner } from 'typeorm';
import { liftStatementTimeout } from 'src/db/migration-utils/statement-timeout';

/**
 * Every recording had one summary, generated from the built-in template when
 * its audio was uploaded; its search chunks now name it.
 */
export class BackfillRecordingSummarySets1797372565055 implements MigrationInterface {
  name = 'BackfillRecordingSummarySets1797372565055';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // source_content_chunks holds every document's chunks; only the summary
    // chunks of recording audio are touched.
    const restoreStatementTimeout = await liftStatementTimeout(queryRunner);
    await queryRunner.query(
      `UPDATE "recording_summaries" SET "builtInTemplate" = true, "createdWithRecording" = true`,
    );
    await queryRunner.query(
      `UPDATE "source_content_chunks" AS chunk
       SET "meta" = chunk."meta" || jsonb_build_object('summaryId', summary."id")
       FROM "sources" AS audio
       JOIN "recording_summaries" AS summary ON summary."recordingId" = audio."recordingId"
       WHERE chunk."sourceId" = audio."id"
         AND chunk."meta"->>'kind' = 'summary'
         AND NOT chunk."meta" ? 'summaryId'`,
    );
    await restoreStatementTimeout();
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const restoreStatementTimeout = await liftStatementTimeout(queryRunner);
    await queryRunner.query(
      `UPDATE "source_content_chunks" AS chunk
       SET "meta" = chunk."meta" - 'summaryId'
       FROM "sources" AS audio
       WHERE chunk."sourceId" = audio."id"
         AND audio."recordingId" IS NOT NULL
         AND chunk."meta"->>'kind' = 'summary'`,
    );
    await restoreStatementTimeout();
  }
}
