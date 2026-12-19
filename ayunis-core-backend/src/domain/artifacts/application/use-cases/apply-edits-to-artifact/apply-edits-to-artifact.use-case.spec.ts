import type { TestingModule } from '@nestjs/testing';
import { getFromUserContext } from 'src/common/context/testing/context.fixtures';
import { Test } from '@nestjs/testing';
import type { UUID } from 'crypto';
import { ApplyEditsToArtifactUseCase } from './apply-edits-to-artifact.use-case';
import { ApplyEditsToArtifactCommand } from './apply-edits-to-artifact.command';
import { ArtifactsRepository } from 'src/domain/artifacts/application/ports/artifacts-repository.port';
import {
  ArtifactEditAmbiguousError,
  ArtifactEditNotFoundError,
  ArtifactExpectedVersionMismatchError,
  ArtifactNotFoundError,
  ArtifactTypeMismatchError,
} from 'src/domain/artifacts/application/artifacts.errors';
import { ArtifactType } from 'src/domain/artifacts/domain/value-objects/artifact-type.enum';
import { ArtifactContentTooLargeError } from 'src/domain/artifacts/domain/artifact-content.errors';
import { ARTIFACT_MAX_CONTENT_LENGTH } from 'src/domain/artifacts/domain/artifacts.constants';
import { DocumentArtifact } from 'src/domain/artifacts/domain/artifact.entity';
import { ArtifactVersion } from 'src/domain/artifacts/domain/artifact-version.entity';
import { AuthorType } from 'src/domain/artifacts/domain/value-objects/author-type.enum';
import { ContextService } from 'src/common/context/services/context.service';
import { UpdateArtifactUseCase } from 'src/domain/artifacts/application/use-cases/update-artifact/update-artifact.use-case';

describe('ApplyEditsToArtifactUseCase', () => {
  let useCase: ApplyEditsToArtifactUseCase;
  let artifactsRepository: jest.Mocked<ArtifactsRepository>;
  let updateArtifactUseCase: jest.Mocked<UpdateArtifactUseCase>;

  const mockUserId = '123e4567-e89b-12d3-a456-426614174000' as UUID;

  const mockOrgId = '223e4567-e89b-12d3-a456-426614174999' as UUID;
  const mockArtifactId = '323e4567-e89b-12d3-a456-426614174000' as UUID;
  const mockThreadId = '223e4567-e89b-12d3-a456-426614174000' as UUID;

  beforeEach(async () => {
    const mockRepository = {
      create: jest.fn(),
      findById: jest.fn(),
      findByThreadId: jest.fn(),
      findByIdWithVersions: jest.fn(),
      addVersion: jest.fn(),
      updateCurrentVersionNumber: jest.fn(),
      addVersionAndUpdateArtifact: jest.fn(),
      delete: jest.fn(),
    };

    const mockContextService = {
      get: jest.fn(
        getFromUserContext({ userId: mockUserId, orgId: mockOrgId }),
      ),
    } as unknown as jest.Mocked<ContextService>;

    const mockUpdateUseCase = {
      execute: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ApplyEditsToArtifactUseCase,
        { provide: ArtifactsRepository, useValue: mockRepository },
        { provide: ContextService, useValue: mockContextService },
        { provide: UpdateArtifactUseCase, useValue: mockUpdateUseCase },
      ],
    }).compile();

    useCase = module.get<ApplyEditsToArtifactUseCase>(
      ApplyEditsToArtifactUseCase,
    );
    artifactsRepository = module.get(ArtifactsRepository);
    updateArtifactUseCase = module.get(UpdateArtifactUseCase);
  });

  function createArtifactWithVersions(
    currentContent: string,
  ): DocumentArtifact {
    const currentVersion = new ArtifactVersion({
      artifactId: mockArtifactId,
      versionNumber: 1,
      content: currentContent,
      authorType: AuthorType.USER,
      authorId: mockUserId,
    });

    return new DocumentArtifact({
      id: mockArtifactId,
      threadId: mockThreadId,
      userId: mockUserId,
      title: 'Test Document',
      currentVersionNumber: 1,
      versions: [currentVersion],
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  describe('execute', () => {
    it('should successfully apply a single edit', async () => {
      const originalContent = '<p>Hello world</p>';
      const mockArtifact = createArtifactWithVersions(originalContent);

      const mockVersion = new ArtifactVersion({
        artifactId: mockArtifactId,
        versionNumber: 2,
        content: '<p>Hello universe</p>',
        authorType: AuthorType.ASSISTANT,
        authorId: null,
      });

      artifactsRepository.findByIdWithVersions.mockResolvedValue(mockArtifact);
      updateArtifactUseCase.execute.mockResolvedValue(mockVersion);

      const command = new ApplyEditsToArtifactCommand({
        artifactId: mockArtifactId,
        edits: [{ oldText: 'world', newText: 'universe' }],
        authorType: AuthorType.ASSISTANT,
      });

      const result = await useCase.execute(command);

      expect(artifactsRepository.findByIdWithVersions).toHaveBeenCalledWith(
        mockArtifactId,
        mockUserId,
      );
      expect(updateArtifactUseCase.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          artifactId: mockArtifactId,
          content: '<p>Hello universe</p>',
          authorType: AuthorType.ASSISTANT,
        }),
      );
      expect(result).toBe(mockVersion);
    });

    it('should successfully apply multiple sequential edits', async () => {
      const originalContent = '<p>The quick brown fox</p>';
      const mockArtifact = createArtifactWithVersions(originalContent);

      const mockVersion = new ArtifactVersion({
        artifactId: mockArtifactId,
        versionNumber: 2,
        content: '<p>The slow red cat</p>',
        authorType: AuthorType.ASSISTANT,
        authorId: null,
      });

      artifactsRepository.findByIdWithVersions.mockResolvedValue(mockArtifact);
      updateArtifactUseCase.execute.mockResolvedValue(mockVersion);

      const command = new ApplyEditsToArtifactCommand({
        artifactId: mockArtifactId,
        edits: [
          { oldText: 'quick', newText: 'slow' },
          { oldText: 'brown', newText: 'red' },
          { oldText: 'fox', newText: 'cat' },
        ],
        authorType: AuthorType.ASSISTANT,
      });

      await useCase.execute(command);

      expect(updateArtifactUseCase.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          content: '<p>The slow red cat</p>',
        }),
      );
    });

    it('should throw ArtifactEditNotFoundError when old_text is not found', async () => {
      const originalContent = '<p>Hello world</p>';
      const mockArtifact = createArtifactWithVersions(originalContent);

      artifactsRepository.findByIdWithVersions.mockResolvedValue(mockArtifact);

      const command = new ApplyEditsToArtifactCommand({
        artifactId: mockArtifactId,
        edits: [{ oldText: 'nonexistent', newText: 'replacement' }],
        authorType: AuthorType.ASSISTANT,
      });

      await expect(useCase.execute(command)).rejects.toThrow(
        ArtifactEditNotFoundError,
      );
    });

    it('should throw ArtifactEditAmbiguousError when old_text matches multiple locations', async () => {
      const originalContent = '<p>test test</p>';
      const mockArtifact = createArtifactWithVersions(originalContent);

      artifactsRepository.findByIdWithVersions.mockResolvedValue(mockArtifact);

      const command = new ApplyEditsToArtifactCommand({
        artifactId: mockArtifactId,
        edits: [{ oldText: 'test', newText: 'replacement' }],
        authorType: AuthorType.ASSISTANT,
      });

      await expect(useCase.execute(command)).rejects.toThrow(
        ArtifactEditAmbiguousError,
      );
    });

    it('should throw ArtifactContentTooLargeError when content exceeds maximum length', async () => {
      const originalContent = '<p>short</p>';
      const mockArtifact = createArtifactWithVersions(originalContent);

      artifactsRepository.findByIdWithVersions.mockResolvedValue(mockArtifact);

      // Create a very large replacement string
      const largeText = 'x'.repeat(ARTIFACT_MAX_CONTENT_LENGTH + 1);

      const command = new ApplyEditsToArtifactCommand({
        artifactId: mockArtifactId,
        edits: [{ oldText: 'short', newText: largeText }],
        authorType: AuthorType.ASSISTANT,
      });

      await expect(useCase.execute(command)).rejects.toThrow(
        ArtifactContentTooLargeError,
      );
    });

    it('should throw ArtifactExpectedVersionMismatchError when expected version does not match', async () => {
      const advancedArtifact = new DocumentArtifact({
        id: mockArtifactId,
        threadId: mockThreadId,
        userId: mockUserId,
        title: 'Test Document',
        currentVersionNumber: 5,
        versions: [
          new ArtifactVersion({
            artifactId: mockArtifactId,
            versionNumber: 5,
            content: '<p>User-edited content</p>',
            authorType: AuthorType.USER,
            authorId: mockUserId,
          }),
        ],
      });

      artifactsRepository.findByIdWithVersions.mockResolvedValue(
        advancedArtifact,
      );

      const command = new ApplyEditsToArtifactCommand({
        artifactId: mockArtifactId,
        edits: [{ oldText: 'Hello', newText: 'Hi' }],
        authorType: AuthorType.ASSISTANT,
        expectedVersionNumber: 1,
      });

      await expect(useCase.execute(command)).rejects.toThrow(
        ArtifactExpectedVersionMismatchError,
      );
    });

    it('should succeed when expected version matches current version', async () => {
      const originalContent = '<p>Hello world</p>';
      const mockArtifact = createArtifactWithVersions(originalContent);

      const mockVersion = new ArtifactVersion({
        artifactId: mockArtifactId,
        versionNumber: 2,
        content: '<p>Hello universe</p>',
        authorType: AuthorType.ASSISTANT,
        authorId: null,
      });

      artifactsRepository.findByIdWithVersions.mockResolvedValue(mockArtifact);
      updateArtifactUseCase.execute.mockResolvedValue(mockVersion);

      const command = new ApplyEditsToArtifactCommand({
        artifactId: mockArtifactId,
        edits: [{ oldText: 'world', newText: 'universe' }],
        authorType: AuthorType.ASSISTANT,
        expectedVersionNumber: 1,
      });

      const result = await useCase.execute(command);
      expect(result).toBe(mockVersion);
    });

    it('refuses edits meant for a JSX artifact on an artifact of another type', async () => {
      artifactsRepository.findByIdWithVersions.mockResolvedValue(
        createArtifactWithVersions('<p>Hello world</p>'),
      );

      const command = new ApplyEditsToArtifactCommand({
        artifactId: mockArtifactId,
        edits: [{ oldText: 'world', newText: 'universe' }],
        authorType: AuthorType.ASSISTANT,
        expectedVersionNumber: 1,
        expectedType: ArtifactType.JSX,
      });

      await expect(useCase.execute(command)).rejects.toThrow(
        ArtifactTypeMismatchError,
      );
      expect(updateArtifactUseCase.execute).not.toHaveBeenCalled();
    });

    it('writes the edits only onto the version they were computed from, so a concurrent save is not overwritten', async () => {
      artifactsRepository.findByIdWithVersions.mockResolvedValue(
        createArtifactWithVersions('<p>Hello world</p>'),
      );
      updateArtifactUseCase.execute.mockRejectedValue(
        new ArtifactExpectedVersionMismatchError(mockArtifactId, 1, 2),
      );

      const command = new ApplyEditsToArtifactCommand({
        artifactId: mockArtifactId,
        edits: [{ oldText: 'world', newText: 'universe' }],
        authorType: AuthorType.ASSISTANT,
      });

      await expect(useCase.execute(command)).rejects.toThrow(
        ArtifactExpectedVersionMismatchError,
      );
      expect(updateArtifactUseCase.execute).toHaveBeenCalledWith(
        expect.objectContaining({ expectedVersionNumber: 1 }),
      );
    });

    it('should throw ArtifactNotFoundError when artifact does not exist', async () => {
      artifactsRepository.findByIdWithVersions.mockResolvedValue(null);

      const command = new ApplyEditsToArtifactCommand({
        artifactId: mockArtifactId,
        edits: [{ oldText: 'test', newText: 'replacement' }],
        authorType: AuthorType.ASSISTANT,
      });

      await expect(useCase.execute(command)).rejects.toThrow(
        ArtifactNotFoundError,
      );
    });
  });
});
