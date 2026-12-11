import { randomUUID, type UUID } from 'crypto';
import {
  ORPHANED_SOURCE_MIN_AGE_MS,
  SweepOrphanedSourcesUseCase,
} from './sweep-orphaned-sources.use-case';
import type { SourceRepository } from 'src/domain/sources/application/ports/source.repository';
import type { DeleteSourcesUseCase } from 'src/domain/sources/application/use-cases/delete-sources/delete-sources.use-case';
import type { DeleteSourcesCommand } from 'src/domain/sources/application/use-cases/delete-sources/delete-sources.command';
import { createMockSourceRepository } from 'src/domain/sources/application/testing/source.fixtures';

describe(SweepOrphanedSourcesUseCase.name, () => {
  const now = new Date('2026-12-01T02:45:00Z');
  const org = '22222222-2222-2222-2222-222222222222' as UUID;
  const otherOrg = '33333333-3333-3333-3333-333333333333' as UUID;
  const withKey = '00000000-0000-0000-0000-00000000000a' as UUID;
  const withKey2 = '00000000-0000-0000-0000-00000000000b' as UUID;
  const keyless = '00000000-0000-0000-0000-00000000000c' as UUID;

  let repo: jest.Mocked<SourceRepository>;
  let deleteSources: { execute: jest.Mock };
  let useCase: SweepOrphanedSourcesUseCase;

  const deleteCommands = (): DeleteSourcesCommand[] =>
    deleteSources.execute.mock.calls.map(
      ([command]: [DeleteSourcesCommand]) => command,
    );

  beforeEach(() => {
    repo = createMockSourceRepository();
    repo.findOrphaned.mockResolvedValue([
      { id: withKey, storageKey: `${org}/uploads/s1/a.pdf` },
      { id: keyless, storageKey: null },
      { id: withKey2, storageKey: `${org}/uploads/s2/b.pdf` },
    ]);
    deleteSources = { execute: jest.fn().mockResolvedValue(undefined) };
    useCase = new SweepOrphanedSourcesUseCase(
      repo,
      deleteSources as unknown as DeleteSourcesUseCase,
    );
  });

  it('deletes month-old unreferenced sources, grouped by the org read from their original', async () => {
    await expect(useCase.execute(now)).resolves.toEqual({
      candidateCount: 3,
      deletedCount: 3,
      failedCount: 0,
    });

    expect(repo.findOrphaned).toHaveBeenCalledWith(
      new Date(now.getTime() - ORPHANED_SOURCE_MIN_AGE_MS),
      5000,
    );
    expect(deleteCommands()).toEqual([
      expect.objectContaining({ sourceIds: [withKey, withKey2], orgId: org }),
      expect.objectContaining({ sourceIds: [keyless], orgId: null }),
    ]);
  });

  it('never loads the candidates themselves to learn their org', async () => {
    await useCase.execute(now);

    expect(repo.findByIds).not.toHaveBeenCalled();
    expect(repo.findById).not.toHaveBeenCalled();
  });

  it('hands every candidate to deletion exactly once, 500 per org at a time', async () => {
    const orphansOf = (orgId: UUID, count: number) =>
      Array.from({ length: count }, () => ({
        id: randomUUID(),
        storageKey: `${orgId}/uploads/${randomUUID()}/table.xlsx`,
      }));
    const first = orphansOf(org, 1201);
    const second = orphansOf(otherOrg, 3);
    repo.findOrphaned.mockResolvedValue([...first, ...second]);

    await expect(useCase.execute(now)).resolves.toEqual({
      candidateCount: 1204,
      deletedCount: 1204,
      failedCount: 0,
    });

    expect(
      deleteCommands().map(({ orgId, sourceIds }) => [orgId, sourceIds.length]),
    ).toEqual([
      [org, 500],
      [org, 500],
      [org, 201],
      [otherOrg, 3],
    ]);
    expect(deleteCommands().flatMap(({ sourceIds }) => sourceIds)).toEqual(
      [...first, ...second].map(({ id }) => id),
    );
  });

  it('counts a failed batch and keeps going', async () => {
    deleteSources.execute.mockRejectedValueOnce(new Error('index down'));

    await expect(useCase.execute(now)).resolves.toEqual({
      candidateCount: 3,
      deletedCount: 1,
      failedCount: 2,
    });
    expect(deleteSources.execute).toHaveBeenCalledTimes(2);
  });

  it('does nothing when no source is orphaned', async () => {
    repo.findOrphaned.mockResolvedValue([]);

    await expect(useCase.execute(now)).resolves.toEqual({
      candidateCount: 0,
      deletedCount: 0,
      failedCount: 0,
    });
    expect(deleteSources.execute).not.toHaveBeenCalled();
  });
});
