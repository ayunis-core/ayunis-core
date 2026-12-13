import { ReleaseProcessedOriginalsUseCase } from './release-processed-originals.use-case';
import type { SourceRepository } from 'src/domain/sources/application/ports/source.repository.port';
import type { CleanupSourceProcessingCommand } from 'src/domain/sources/application/use-cases/cleanup-source-processing/cleanup-source-processing.command';
import type { CleanupSourceProcessingUseCase } from 'src/domain/sources/application/use-cases/cleanup-source-processing/cleanup-source-processing.use-case';

describe(ReleaseProcessedOriginalsUseCase.name, () => {
  const now = new Date('2026-12-11T12:15:00Z');

  it('removes every original of a backlog and spares chat uploads of the last 24 hours', async () => {
    const forgetProcessedOriginals = jest
      .fn<Promise<string[]>, [Date, number]>()
      .mockResolvedValueOnce(['org/uploads/s1/a.pdf', 'org/synced/d1/b.pdf'])
      .mockResolvedValueOnce(['org/uploads/s2/c.pdf'])
      .mockResolvedValue([]);
    const removed: string[] = [];
    const useCase = new ReleaseProcessedOriginalsUseCase(
      { forgetProcessedOriginals } as unknown as SourceRepository,
      {
        execute: (command: CleanupSourceProcessingCommand) => {
          removed.push(...command.storageKeys);
          return Promise.resolve();
        },
      } as unknown as CleanupSourceProcessingUseCase,
    );

    await expect(useCase.execute(now)).resolves.toBe(3);

    expect(removed).toEqual([
      'org/uploads/s1/a.pdf',
      'org/synced/d1/b.pdf',
      'org/uploads/s2/c.pdf',
    ]);
    expect(forgetProcessedOriginals.mock.calls[0][0]).toEqual(
      new Date('2026-12-10T12:15:00Z'),
    );
  });
});
