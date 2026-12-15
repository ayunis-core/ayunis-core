import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';
import { CreateProcessingSourceUseCase } from './create-processing-source.use-case';
import { CreateProcessingSourceCommand } from './create-processing-source.command';
import { SourceRepository } from 'src/domain/sources/application/ports/source.repository.port';
import { createMockSourceRepository } from 'src/domain/sources/testing/source.fixtures';
import { SourceStatus } from 'src/domain/sources/domain/source-status.enum';
import { FileType, TextType } from 'src/domain/sources/domain/source-type.enum';
import { UnsupportedSourceFileTypeError } from 'src/domain/sources/application/sources.errors';
import { SourceCreator } from 'src/domain/sources/domain/source-creator.enum';

describe('CreateProcessingSourceUseCase', () => {
  let useCase: CreateProcessingSourceUseCase;
  let mockSourceRepository: jest.Mocked<SourceRepository>;

  beforeEach(async () => {
    mockSourceRepository = createMockSourceRepository();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateProcessingSourceUseCase,
        { provide: SourceRepository, useValue: mockSourceRepository },
      ],
    }).compile();

    useCase = module.get(CreateProcessingSourceUseCase);
  });

  it('keeps a queued PDF out of stale-processing cleanup until a worker claims it', async () => {
    const command = new CreateProcessingSourceCommand({
      fileType: 'application/pdf',
      fileName: 'Stadtratsbeschluss_2025.pdf',
    });

    const result = await useCase.execute(command);

    expect(result.status).toBe(SourceStatus.PROCESSING);
    expect(result.name).toBe('Stadtratsbeschluss_2025.pdf');
    expect(result.fileType).toBe(FileType.PDF);
    expect(result.textType).toBe(TextType.FILE);
    expect(result.processingStartedAt).toBeNull();
    expect(mockSourceRepository.save).toHaveBeenCalledTimes(1);
  });

  it('creates the source as the creator the caller names, so an imported file is not listed as an upload', async () => {
    const result = await useCase.execute(
      new CreateProcessingSourceCommand({
        fileType: 'application/pdf',
        fileName: 'antrag.pdf',
        createdBy: SourceCreator.SYSTEM,
      }),
    );

    expect(result.createdBy).toBe(SourceCreator.SYSTEM);
  });

  it('should create a FileSource with PROCESSING status for DOCX', async () => {
    const command = new CreateProcessingSourceCommand({
      fileType:
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      fileName: 'Bericht.docx',
    });

    const result = await useCase.execute(command);

    expect(result.fileType).toBe(FileType.DOCX);
    expect(result.status).toBe(SourceStatus.PROCESSING);
  });

  it.each([
    ['application/vnd.oasis.opendocument.text', 'Brief.odt', FileType.ODT],
    [
      'application/vnd.oasis.opendocument.presentation',
      'Praesentation.odp',
      FileType.ODP,
    ],
  ])(
    'should create a FileSource with PROCESSING status for %s',
    async (mimeType, fileName, expectedFileType) => {
      const command = new CreateProcessingSourceCommand({
        fileType: mimeType,
        fileName,
      });

      const result = await useCase.execute(command);

      expect(result.fileType).toBe(expectedFileType);
      expect(result.textType).toBe(TextType.FILE);
      expect(result.status).toBe(SourceStatus.PROCESSING);
    },
  );

  it.each([
    ['audio/mpeg', 'meeting.mp3'],
    ['audio/x-m4a', 'voice-memo.m4a'],
    ['audio/wav', 'interview.wav'],
    ['audio/webm', 'recording.webm'],
  ])(
    'should create a FileSource with PROCESSING status for audio (%s)',
    async (mimeType, fileName) => {
      const command = new CreateProcessingSourceCommand({
        fileType: mimeType,
        fileName,
      });

      const result = await useCase.execute(command);

      expect(result.fileType).toBe(FileType.AUDIO);
      expect(result.textType).toBe(TextType.FILE);
      expect(result.status).toBe(SourceStatus.PROCESSING);
      expect(result.processingStartedAt).toBeNull();
    },
  );

  it('should create a FileSource with PROCESSING status for EML', async () => {
    const command = new CreateProcessingSourceCommand({
      fileType: 'message/rfc822',
      fileName: 'Anfrage.eml',
    });

    const result = await useCase.execute(command);

    expect(result.fileType).toBe(FileType.EML);
    expect(result.textType).toBe(TextType.FILE);
    expect(result.status).toBe(SourceStatus.PROCESSING);
  });

  it('should persist an Outlook MSG as an email FileSource', async () => {
    const result = await useCase.execute(
      new CreateProcessingSourceCommand({
        fileType: 'application/vnd.ms-outlook',
        fileName: 'Anfrage.msg',
      }),
    );

    expect(result.fileType).toBe(FileType.EML);
    expect(result.status).toBe(SourceStatus.PROCESSING);
  });

  it('should throw UnsupportedSourceFileTypeError for unsupported file types', async () => {
    const command = new CreateProcessingSourceCommand({
      fileType: 'image/jpeg',
      fileName: 'photo.jpg',
    });

    await expect(useCase.execute(command)).rejects.toThrow(
      UnsupportedSourceFileTypeError,
    );
  });
});
