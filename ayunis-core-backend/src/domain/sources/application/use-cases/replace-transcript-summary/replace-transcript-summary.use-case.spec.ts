jest.mock('@nestjs-cls/transactional', () => ({
  Transactional:
    () =>
    (_target: unknown, _propertyName: string, descriptor: PropertyDescriptor) =>
      descriptor,
}));

import type { UUID } from 'crypto';
import {
  SplitResult,
  TextChunk,
} from 'src/domain/rag/splitters/domain/split-result.entity';
import { TranscriptSummaryIndexer } from 'src/domain/sources/application/services/transcript-summary-indexer.service';
import { createMockSourceReindexRepository } from 'src/domain/sources/testing/source.fixtures';
import { IndexTranscriptSummaryCommand } from 'src/domain/sources/application/use-cases/index-transcript-summary/index-transcript-summary.command';
import { ReplaceTranscriptSummaryUseCase } from './replace-transcript-summary.use-case';

const SOURCE_ID = '11111111-1111-1111-1111-111111111111' as UUID;
const ORG_ID = '22222222-2222-2222-2222-222222222222' as UUID;
const SUMMARY_ID = '55555555-5555-5555-5555-555555555555' as UUID;
const OLD_CHUNK_IDS = [
  '33333333-3333-3333-3333-333333333333',
  '44444444-4444-4444-4444-444444444444',
] as UUID[];

describe('ReplaceTranscriptSummaryUseCase', () => {
  function setup(removed: UUID[] | null) {
    const transcripts = {
      replaceSummaryChunks: jest.fn().mockResolvedValue(removed),
    };
    const splitText = {
      execute: jest
        .fn()
        .mockReturnValue(new SplitResult([new TextChunk('## Neu')], {})),
    };
    const ingest = { execute: jest.fn().mockResolvedValue(undefined) };
    const deleteContent = { execute: jest.fn().mockResolvedValue(undefined) };
    const useCase = new ReplaceTranscriptSummaryUseCase(
      transcripts as never,
      new TranscriptSummaryIndexer(
        splitText as never,
        ingest as never,
        deleteContent as never,
        createMockSourceReindexRepository(),
      ),
    );
    return { useCase, ingest, deleteContent };
  }

  const command = new IndexTranscriptSummaryCommand(
    SOURCE_ID,
    ORG_ID,
    SUMMARY_ID,
    '## Neu',
  );

  it('removes the index entries of the replaced summary, so search no longer finds the old text, and indexes the new one', async () => {
    const { useCase, ingest, deleteContent } = setup(OLD_CHUNK_IDS);

    await expect(useCase.execute(command)).resolves.toBe(true);

    expect(deleteContent.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        documentId: SOURCE_ID,
        chunkIds: OLD_CHUNK_IDS,
      }),
    );
    expect(ingest.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        orgId: ORG_ID,
        entries: [
          expect.objectContaining({ documentId: SOURCE_ID, content: '## Neu' }),
        ],
      }),
    );
  });

  it('touches no index entries when the transcript is gone', async () => {
    const { useCase, ingest, deleteContent } = setup(null);

    await expect(useCase.execute(command)).resolves.toBe(false);

    expect(deleteContent.execute).not.toHaveBeenCalled();
    expect(ingest.execute).not.toHaveBeenCalled();
  });
});
