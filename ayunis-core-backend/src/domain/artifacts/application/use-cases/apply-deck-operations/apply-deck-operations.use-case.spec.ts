import type { UUID } from 'crypto';
import { getFromUserContext } from 'src/common/context/testing/context.fixtures';
import type { ContextService } from 'src/common/context/services/context.service';
import type { ArtifactsRepository } from 'src/domain/artifacts/application/ports/artifacts-repository.port';
import {
  ArtifactExpectedVersionMismatchError,
  ArtifactTypeMismatchError,
} from 'src/domain/artifacts/application/artifacts.errors';
import type { UpdateArtifactUseCase } from 'src/domain/artifacts/application/use-cases/update-artifact/update-artifact.use-case';
import type { UpdateArtifactCommand } from 'src/domain/artifacts/application/use-cases/update-artifact/update-artifact.command';
import {
  DeckArtifact,
  JsxArtifact,
} from 'src/domain/artifacts/domain/artifact.entity';
import { ArtifactVersion } from 'src/domain/artifacts/domain/artifact-version.entity';
import { AuthorType } from 'src/domain/artifacts/domain/value-objects/author-type.enum';
import { DeckContent } from 'src/domain/artifacts/domain/value-objects/deck-content';
import { ApplyDeckOperationsUseCase } from './apply-deck-operations.use-case';
import { ApplyDeckOperationsCommand } from './apply-deck-operations.command';

const userId = '123e4567-e89b-12d3-a456-426614174000' as UUID;
const orgId = '223e4567-e89b-12d3-a456-426614174999' as UUID;
const threadId = '323e4567-e89b-12d3-a456-426614174000' as UUID;

const deckContent = DeckContent.fromSlideCodes(
  [
    'export default () => <h1>Haushalt 2027</h1>;',
    'export default () => <h1>Schulen</h1>;',
  ],
  (() => {
    const ids = ['title', 'schools'];
    return () => ids.shift() ?? 'extra';
  })(),
).serialize();

function withCurrentVersion<T extends DeckArtifact | JsxArtifact>(
  artifact: T,
  content: string,
): T {
  const version = new ArtifactVersion({
    artifactId: artifact.id,
    versionNumber: artifact.currentVersionNumber,
    content,
    authorType: AuthorType.ASSISTANT,
  });
  return Object.assign(artifact, { versions: [version] });
}

function setup(artifact: DeckArtifact | JsxArtifact) {
  const repository = {
    findWithCurrentVersionByIds: jest.fn().mockResolvedValue([artifact]),
  };
  const update = {
    execute: jest.fn((command: UpdateArtifactCommand) =>
      Promise.resolve(
        new ArtifactVersion({
          artifactId: command.artifactId,
          versionNumber: (command.expectedVersionNumber ?? 0) + 1,
          content: command.content ?? '',
          authorType: AuthorType.ASSISTANT,
        }),
      ),
    ),
  };
  const context = { get: jest.fn(getFromUserContext({ userId, orgId })) };
  const useCase = new ApplyDeckOperationsUseCase(
    repository as unknown as ArtifactsRepository,
    context as unknown as ContextService,
    update as unknown as UpdateArtifactUseCase,
  );
  return { useCase, update };
}

const changeSchools = (expectedVersionNumber: number) =>
  new ApplyDeckOperationsCommand({
    artifactId: '423e4567-e89b-12d3-a456-426614174000',
    operations: [
      {
        kind: 'edit',
        slideId: 'schools',
        oldText: 'Schulen',
        newText: 'Grundschulen',
      },
    ],
    authorType: AuthorType.ASSISTANT,
    expectedVersionNumber,
  });

describe('ApplyDeckOperationsUseCase', () => {
  const deck = () =>
    withCurrentVersion(
      new DeckArtifact({
        id: '423e4567-e89b-12d3-a456-426614174000',
        threadId,
        userId,
        title: 'Haushalt 2027',
        currentVersionNumber: 3,
      }),
      deckContent,
    );

  it('writes the changed deck only on top of the version the operations were applied to', async () => {
    const { useCase, update } = setup(deck());

    const result = await useCase.execute(changeSchools(3));

    const written = update.execute.mock.calls[0][0];
    expect(written.expectedVersionNumber).toBe(3);
    expect(DeckContent.parse(written.content ?? '').slides).toEqual([
      { id: 'title', code: 'export default () => <h1>Haushalt 2027</h1>;' },
      { id: 'schools', code: 'export default () => <h1>Grundschulen</h1>;' },
    ]);
    expect(result.version.versionNumber).toBe(4);
    expect(result.changes.changed).toEqual(['schools']);
  });

  it('refuses a stale expected version without writing', async () => {
    const { useCase, update } = setup(deck());

    await expect(useCase.execute(changeSchools(2))).rejects.toThrow(
      ArtifactExpectedVersionMismatchError,
    );
    expect(update.execute).not.toHaveBeenCalled();
  });

  it('refuses an artifact that is not a deck', async () => {
    const dashboard = withCurrentVersion(
      new JsxArtifact({
        id: '423e4567-e89b-12d3-a456-426614174000',
        threadId,
        userId,
        title: 'Wartezeiten',
        currentVersionNumber: 3,
      }),
      'export default () => <h1>Schulen</h1>;',
    );
    const { useCase } = setup(dashboard);

    await expect(useCase.execute(changeSchools(3))).rejects.toThrow(
      ArtifactTypeMismatchError,
    );
  });
});
