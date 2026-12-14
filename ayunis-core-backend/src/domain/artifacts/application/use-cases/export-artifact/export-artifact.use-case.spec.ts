import type { TestingModule } from '@nestjs/testing';
import { getFromUserContext } from 'src/common/context/testing/context.fixtures';
import { Test } from '@nestjs/testing';
import * as JSZip from 'jszip';
import { Readable } from 'stream';
import { UnauthorizedAccessError } from 'src/common/errors/unauthorized-access.error';
import type { UUID } from 'crypto';
import { ExportArtifactUseCase } from './export-artifact.use-case';
import { ExportArtifactCommand } from './export-artifact.command';
import { ArtifactsRepository } from 'src/domain/artifacts/application/ports/artifacts-repository.port';
import { DocumentExportPort } from 'src/domain/documents/application/ports/document-export.port';
import { SpreadsheetExportPort } from 'src/domain/artifacts/application/ports/spreadsheet-export.port';
import {
  ArtifactNotFoundError,
  ArtifactNotExportableError,
} from 'src/domain/artifacts/application/artifacts.errors';
import {
  DocumentArtifact,
  SpreadsheetArtifact,
} from 'src/domain/artifacts/domain/artifact.entity';
import { SPREADSHEET_CONTENT_FORMAT } from 'src/domain/artifacts/domain/value-objects/spreadsheet-content';
import { ArtifactVersion } from 'src/domain/artifacts/domain/artifact-version.entity';
import { AuthorType } from 'src/domain/artifacts/domain/value-objects/author-type.enum';
import { ContextService } from 'src/common/context/services/context.service';
import { DocumentExportTimeoutError } from 'src/domain/documents/application/documents.errors';
import { ExportDocumentUseCase } from 'src/domain/documents/application/use-cases/export-document/export-document.use-case';
import { GetDocumentDefaultsUseCase } from 'src/domain/documents/application/use-cases/get-document-defaults/get-document-defaults.use-case';
import type { DocumentTypography } from 'src/domain/documents/domain/value-objects/document-typography';
import { FindLetterheadUseCase } from 'src/domain/letterheads/application/use-cases/find-letterhead/find-letterhead.use-case';
import { DownloadObjectUseCase } from 'src/domain/storage/application/use-cases/download-object/download-object.use-case';
import { DownloadObjectCommand } from 'src/domain/storage/application/use-cases/download-object/download-object.command';
import { Letterhead } from 'src/domain/letterheads/domain/letterhead.entity';
import { LetterheadNotFoundError } from 'src/domain/letterheads/application/letterheads.errors';
import { GetThreadPiiMasksUseCase } from 'src/domain/thread-pii-masks/application/use-cases/get-thread-pii-masks/get-thread-pii-masks.use-case';
import { ThreadPiiMask } from 'src/domain/thread-pii-masks/domain/thread-pii-mask.entity';
import { PiiCategory } from 'src/common/anonymization/domain/pii-category.enum';
import { HtmlDocumentExportService } from 'src/domain/documents/infrastructure/adapters/export/html-document-export.service';
import { PdfLetterheadCompositor } from 'src/domain/documents/infrastructure/adapters/export/pdf-letterhead-compositor';

function createBufferStream(buf: Buffer): NodeJS.ReadableStream {
  const readable = new Readable();
  readable.push(buf);
  readable.push(null);
  return readable;
}

describe('ExportArtifactUseCase', () => {
  let useCase: ExportArtifactUseCase;
  let artifactsRepository: jest.Mocked<ArtifactsRepository>;
  let documentExportPort: jest.Mocked<DocumentExportPort>;
  let spreadsheetExportPort: jest.Mocked<SpreadsheetExportPort>;
  let getDocumentDefaults: jest.Mocked<GetDocumentDefaultsUseCase>;
  const unspecifiedTypography = { fontFamily: null, fontSizePt: null };
  let findLetterheadUseCase: jest.Mocked<FindLetterheadUseCase>;
  let downloadObjectUseCase: jest.Mocked<DownloadObjectUseCase>;
  let getThreadPiiMasksUseCase: jest.Mocked<GetThreadPiiMasksUseCase>;

  const mockUserId = '123e4567-e89b-12d3-a456-426614174000' as UUID;
  const mockOrgId = '423e4567-e89b-12d3-a456-426614174000' as UUID;
  const mockArtifactId = '323e4567-e89b-12d3-a456-426614174000' as UUID;
  const mockThreadId = '223e4567-e89b-12d3-a456-426614174000' as UUID;
  const mockLetterheadId = '523e4567-e89b-12d3-a456-426614174000' as UUID;

  beforeEach(async () => {
    const mockRepository = {
      create: jest.fn(),
      findById: jest.fn(),
      findByThreadId: jest.fn(),
      findByIdWithVersions: jest.fn(),
      addVersion: jest.fn(),
      updateCurrentVersionNumber: jest.fn(),
      delete: jest.fn(),
    };

    const mockExportPort = {
      exportToDocx: jest.fn(),
      exportToPdf: jest.fn(),
    };

    const mockSpreadsheetExportPort = {
      exportToXlsx: jest.fn(),
      exportToCsv: jest.fn(),
    };

    const mockContextService = {
      get: jest.fn(
        getFromUserContext({ userId: mockUserId, orgId: mockOrgId }),
      ),
    } as unknown as jest.Mocked<ContextService>;

    const mockFindLetterhead = {
      execute: jest.fn(),
    };

    const mockDownloadObject = {
      execute: jest.fn(),
    };

    const mockGetThreadPiiMasks = {
      execute: jest.fn().mockResolvedValue([]),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ExportArtifactUseCase,
        ExportDocumentUseCase,
        { provide: ArtifactsRepository, useValue: mockRepository },
        { provide: DocumentExportPort, useValue: mockExportPort },
        { provide: SpreadsheetExportPort, useValue: mockSpreadsheetExportPort },
        { provide: ContextService, useValue: mockContextService },
        { provide: FindLetterheadUseCase, useValue: mockFindLetterhead },
        {
          provide: GetDocumentDefaultsUseCase,
          useValue: {
            execute: jest.fn().mockResolvedValue(unspecifiedTypography),
          },
        },
        { provide: DownloadObjectUseCase, useValue: mockDownloadObject },
        { provide: GetThreadPiiMasksUseCase, useValue: mockGetThreadPiiMasks },
      ],
    }).compile();

    useCase = module.get<ExportArtifactUseCase>(ExportArtifactUseCase);
    artifactsRepository = module.get(ArtifactsRepository);
    documentExportPort = module.get(DocumentExportPort);
    spreadsheetExportPort = module.get(SpreadsheetExportPort);
    findLetterheadUseCase = module.get(FindLetterheadUseCase);
    getDocumentDefaults = module.get(GetDocumentDefaultsUseCase);
    downloadObjectUseCase = module.get(DownloadObjectUseCase);
    getThreadPiiMasksUseCase = module.get(GetThreadPiiMasksUseCase);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  function createArtifact(overrides?: {
    title?: string;
    letterheadId?: UUID | null;
  }): DocumentArtifact {
    return new DocumentArtifact({
      id: mockArtifactId,
      threadId: mockThreadId,
      userId: mockUserId,
      title: overrides?.title ?? 'Council Meeting Notes',
      letterheadId: overrides?.letterheadId ?? null,
      currentVersionNumber: 1,
      versions: [
        new ArtifactVersion({
          artifactId: mockArtifactId,
          versionNumber: 1,
          content: '<p>Meeting notes content</p>',
          authorType: AuthorType.ASSISTANT,
        }),
      ],
    });
  }

  function createLetterhead(
    typography?: Partial<DocumentTypography>,
  ): Letterhead {
    return new Letterhead({
      id: mockLetterheadId,
      orgId: mockOrgId,
      name: 'Stadtbriefpapier',
      ...typography,
      firstPageStoragePath: 'letterheads/org1/lh1/first-page.pdf',
      continuationPageStoragePath: 'letterheads/org1/lh1/continuation.pdf',
      firstPageMargins: { top: 55, right: 15, bottom: 20, left: 15 },
      continuationPageMargins: { top: 20, right: 15, bottom: 20, left: 15 },
    });
  }

  it('exports the current DOCX version with organization typography without a letterhead', async () => {
    const artifact = new DocumentArtifact({
      id: mockArtifactId,
      threadId: mockThreadId,
      userId: mockUserId,
      title: 'Annual Report 2026',
      currentVersionNumber: 2,
      versions: [
        new ArtifactVersion({
          artifactId: mockArtifactId,
          versionNumber: 1,
          content: '<p>Old content</p>',
          authorType: AuthorType.ASSISTANT,
        }),
        new ArtifactVersion({
          artifactId: mockArtifactId,
          versionNumber: 2,
          content: '<h1>Annual Report</h1><p>Current content</p>',
          authorType: AuthorType.USER,
          authorId: mockUserId,
        }),
      ],
    });

    artifactsRepository.findByIdWithVersions.mockResolvedValue(artifact);
    getDocumentDefaults.execute.mockResolvedValue({
      fontFamily: 'Times New Roman',
      fontSizePt: 10,
    });
    const exporter = new HtmlDocumentExportService(
      new PdfLetterheadCompositor(),
    );
    documentExportPort.exportToDocx.mockImplementation(
      exporter.exportToDocx.bind(exporter),
    );

    const command = new ExportArtifactCommand({
      artifactId: mockArtifactId,
      format: 'docx',
    });

    const result = await useCase.execute(command);

    expect(result.fileName).toBe('Annual Report 2026.docx');
    expect(result.mimeType).toContain('wordprocessingml');

    const docx = await JSZip.loadAsync(result.buffer);
    const documentXml = await docx.file('word/document.xml')?.async('text');
    const stylesXml = await docx.file('word/styles.xml')?.async('text');
    const defaultsXml = stylesXml?.match(
      /<w:docDefaults>.*?<\/w:docDefaults>/,
    )?.[0];

    expect(documentXml).toContain('Current content');
    expect(documentXml).not.toContain('Old content');
    expect(defaultsXml).toContain('w:ascii="Times New Roman"');
    expect(defaultsXml).toContain('<w:sz w:val="20"');
    expect(docx.file(/^word\/header\d+\.xml$/)).toHaveLength(0);
  });

  it('exports the assigned letterhead and effective typography to Word', async () => {
    const firstPagePdf = Buffer.from('%PDF-first');
    const continuationPagePdf = Buffer.from('%PDF-continuation');
    artifactsRepository.findByIdWithVersions.mockResolvedValue(
      createArtifact({ letterheadId: mockLetterheadId }),
    );
    findLetterheadUseCase.execute.mockResolvedValue(
      createLetterhead({ fontSizePt: 10 }),
    );
    getDocumentDefaults.execute.mockResolvedValue({
      fontFamily: 'Calibri',
      fontSizePt: 12,
    });
    downloadObjectUseCase.execute
      .mockResolvedValueOnce(createBufferStream(firstPagePdf))
      .mockResolvedValueOnce(createBufferStream(continuationPagePdf));
    documentExportPort.exportToDocx.mockResolvedValue(Buffer.from('docx'));

    await useCase.execute(
      new ExportArtifactCommand({ artifactId: mockArtifactId, format: 'docx' }),
    );

    expect(documentExportPort.exportToDocx).toHaveBeenCalledWith(
      '<p>Meeting notes content</p>',
      expect.objectContaining({ firstPagePdf, continuationPagePdf }),
      { fontFamily: 'Calibri', fontSizePt: 10 },
    );
  });

  it('should export the current version as PDF without letterhead', async () => {
    const artifact = createArtifact();
    const defaults = {
      fontFamily: 'Times New Roman',
      fontSizePt: 10,
    } satisfies DocumentTypography;
    getDocumentDefaults.execute.mockResolvedValue(defaults);
    const pdfBuffer = Buffer.from('fake-pdf-content');
    artifactsRepository.findByIdWithVersions.mockResolvedValue(artifact);
    documentExportPort.exportToPdf.mockResolvedValue(pdfBuffer);

    const command = new ExportArtifactCommand({
      artifactId: mockArtifactId,
      format: 'pdf',
    });

    const result = await useCase.execute(command);

    expect(result.buffer).toBe(pdfBuffer);
    expect(result.fileName).toBe('Council Meeting Notes.pdf');
    expect(result.mimeType).toBe('application/pdf');
    expect(documentExportPort.exportToPdf).toHaveBeenCalledWith(
      '<p>Meeting notes content</p>',
      undefined,
      defaults,
      undefined,
    );
  });

  it('should export PDF with letterhead when artifact has letterheadId', async () => {
    const artifact = createArtifact({ letterheadId: mockLetterheadId });
    const letterhead = createLetterhead({ fontFamily: 'Courier New' });
    getDocumentDefaults.execute.mockResolvedValue({
      fontFamily: 'Times New Roman',
      fontSizePt: 10,
    });
    const pdfBuffer = Buffer.from('fake-composited-pdf');
    const firstPageBuf = Buffer.from('%PDF-first');
    const contPageBuf = Buffer.from('%PDF-continuation');

    artifactsRepository.findByIdWithVersions.mockResolvedValue(artifact);
    findLetterheadUseCase.execute.mockResolvedValue(letterhead);
    downloadObjectUseCase.execute
      .mockResolvedValueOnce(createBufferStream(firstPageBuf))
      .mockResolvedValueOnce(createBufferStream(contPageBuf));
    documentExportPort.exportToPdf.mockResolvedValue(pdfBuffer);

    const command = new ExportArtifactCommand({
      artifactId: mockArtifactId,
      format: 'pdf',
    });

    const result = await useCase.execute(command);

    expect(result.buffer).toBe(pdfBuffer);
    expect(findLetterheadUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({ letterheadId: mockLetterheadId }),
    );
    expect(downloadObjectUseCase.execute).toHaveBeenCalledTimes(2);
    expect(downloadObjectUseCase.execute).toHaveBeenCalledWith(
      new DownloadObjectCommand('letterheads/org1/lh1/first-page.pdf'),
    );
    expect(downloadObjectUseCase.execute).toHaveBeenCalledWith(
      new DownloadObjectCommand('letterheads/org1/lh1/continuation.pdf'),
    );
    expect(documentExportPort.exportToPdf).toHaveBeenCalledWith(
      '<p>Meeting notes content</p>',
      expect.objectContaining({
        firstPagePdf: firstPageBuf,
        continuationPagePdf: contPageBuf,
        firstPageMargins: { top: 55, right: 15, bottom: 20, left: 15 },
        continuationPageMargins: { top: 20, right: 15, bottom: 20, left: 15 },
      }),
      { fontFamily: 'Courier New', fontSizePt: 10 },
      undefined,
    );
  });

  it('should not retry a timed-out letterhead render', async () => {
    const artifact = createArtifact({ letterheadId: mockLetterheadId });
    const letterhead = createLetterhead();
    const timeout = new DocumentExportTimeoutError(
      new Error('Navigation timeout of 30000 ms exceeded'),
    );

    artifactsRepository.findByIdWithVersions.mockResolvedValue(artifact);
    findLetterheadUseCase.execute.mockResolvedValue(letterhead);
    downloadObjectUseCase.execute
      .mockResolvedValueOnce(createBufferStream(Buffer.from('%PDF-first')))
      .mockResolvedValueOnce(
        createBufferStream(Buffer.from('%PDF-continuation')),
      );
    documentExportPort.exportToPdf.mockRejectedValue(timeout);

    await expect(
      useCase.execute(
        new ExportArtifactCommand({
          artifactId: mockArtifactId,
          format: 'pdf',
        }),
      ),
    ).rejects.toBe(timeout);
    expect(documentExportPort.exportToPdf).toHaveBeenCalledTimes(1);
  });

  it('should export PDF without letterhead when letterhead is not found', async () => {
    const artifact = createArtifact({ letterheadId: mockLetterheadId });
    const pdfBuffer = Buffer.from('fake-pdf');

    artifactsRepository.findByIdWithVersions.mockResolvedValue(artifact);
    findLetterheadUseCase.execute.mockRejectedValue(
      new LetterheadNotFoundError(mockLetterheadId),
    );
    documentExportPort.exportToPdf.mockResolvedValue(pdfBuffer);

    const command = new ExportArtifactCommand({
      artifactId: mockArtifactId,
      format: 'pdf',
    });

    const result = await useCase.execute(command);

    expect(result.buffer).toBe(pdfBuffer);
    expect(documentExportPort.exportToPdf).toHaveBeenCalledWith(
      '<p>Meeting notes content</p>',
      undefined,
      unspecifiedTypography,
      undefined,
    );
    expect(downloadObjectUseCase.execute).not.toHaveBeenCalled();
  });

  it('preserves effective typography when the letterhead PDF download fails', async () => {
    const artifact = createArtifact({ letterheadId: mockLetterheadId });
    const letterhead = createLetterhead({ fontFamily: 'Courier New' });
    getDocumentDefaults.execute.mockResolvedValue({
      fontFamily: 'Times New Roman',
      fontSizePt: 10,
    });
    const pdfBuffer = Buffer.from('fake-pdf-no-letterhead');

    artifactsRepository.findByIdWithVersions.mockResolvedValue(artifact);
    findLetterheadUseCase.execute.mockResolvedValue(letterhead);
    downloadObjectUseCase.execute.mockRejectedValue(
      new Error('Object not found in storage'),
    );
    documentExportPort.exportToPdf.mockResolvedValue(pdfBuffer);

    const command = new ExportArtifactCommand({
      artifactId: mockArtifactId,
      format: 'pdf',
    });

    const result = await useCase.execute(command);

    expect(result.buffer).toBe(pdfBuffer);
    expect(documentExportPort.exportToPdf).toHaveBeenCalledWith(
      '<p>Meeting notes content</p>',
      undefined,
      { fontFamily: 'Courier New', fontSizePt: 10 },
      undefined,
    );
  });

  it('exports an editable DOCX when the assigned letterhead was deleted', async () => {
    const artifact = createArtifact({ letterheadId: mockLetterheadId });
    const docxBuffer = Buffer.from('fake-docx');

    artifactsRepository.findByIdWithVersions.mockResolvedValue(artifact);
    findLetterheadUseCase.execute.mockRejectedValue(
      new LetterheadNotFoundError(mockLetterheadId),
    );
    documentExportPort.exportToDocx.mockResolvedValue(docxBuffer);

    const command = new ExportArtifactCommand({
      artifactId: mockArtifactId,
      format: 'docx',
    });

    const result = await useCase.execute(command);

    expect(result.buffer).toBe(docxBuffer);
    expect(documentExportPort.exportToDocx).toHaveBeenCalledWith(
      '<p>Meeting notes content</p>',
      undefined,
      unspecifiedTypography,
    );
    expect(downloadObjectUseCase.execute).not.toHaveBeenCalled();
  });

  it('should throw ArtifactNotFoundError when artifact does not exist', async () => {
    artifactsRepository.findByIdWithVersions.mockResolvedValue(null);

    const command = new ExportArtifactCommand({
      artifactId: mockArtifactId,
      format: 'pdf',
    });

    await expect(useCase.execute(command)).rejects.toThrow(
      ArtifactNotFoundError,
    );
  });

  it('should sanitize special characters from the file name', async () => {
    const artifact = createArtifact({ title: 'Report <2026> "Final"' });

    artifactsRepository.findByIdWithVersions.mockResolvedValue(artifact);
    documentExportPort.exportToPdf.mockResolvedValue(
      Buffer.from('pdf-content'),
    );

    const command = new ExportArtifactCommand({
      artifactId: mockArtifactId,
      format: 'pdf',
    });

    const result = await useCase.execute(command);

    expect(result.fileName).toBe('Report 2026 Final.pdf');
    expect(result.fileName).not.toContain('<');
    expect(result.fileName).not.toContain('"');
  });

  it('should fallback to "artifact" when title has only non-ASCII characters', async () => {
    const artifact = createArtifact({ title: 'Бюджетний звіт' });

    artifactsRepository.findByIdWithVersions.mockResolvedValue(artifact);
    documentExportPort.exportToPdf.mockResolvedValue(
      Buffer.from('pdf-content'),
    );

    const command = new ExportArtifactCommand({
      artifactId: mockArtifactId,
      format: 'pdf',
    });

    const result = await useCase.execute(command);

    expect(result.fileName).toBe('artifact.pdf');
  });

  it('should throw UnauthorizedAccessError when user is not authenticated', async () => {
    const mockContextService = {
      get: jest.fn(() => undefined),
    } as unknown as jest.Mocked<ContextService>;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ExportArtifactUseCase,
        ExportDocumentUseCase,
        { provide: ArtifactsRepository, useValue: artifactsRepository },
        { provide: DocumentExportPort, useValue: documentExportPort },
        { provide: SpreadsheetExportPort, useValue: spreadsheetExportPort },
        { provide: ContextService, useValue: mockContextService },
        { provide: FindLetterheadUseCase, useValue: findLetterheadUseCase },
        { provide: GetDocumentDefaultsUseCase, useValue: getDocumentDefaults },
        { provide: DownloadObjectUseCase, useValue: downloadObjectUseCase },
        {
          provide: GetThreadPiiMasksUseCase,
          useValue: getThreadPiiMasksUseCase,
        },
      ],
    }).compile();

    const useCaseNoAuth = module.get<ExportArtifactUseCase>(
      ExportArtifactUseCase,
    );

    const command = new ExportArtifactCommand({
      artifactId: mockArtifactId,
      format: 'pdf',
    });

    await expect(useCaseNoAuth.execute(command)).rejects.toThrow(
      UnauthorizedAccessError,
    );
  });

  it('should de-anonymize PII tokens in the content before DOCX export', async () => {
    const artifact = new DocumentArtifact({
      id: mockArtifactId,
      threadId: mockThreadId,
      userId: mockUserId,
      title: 'Anonymous Notes',
      currentVersionNumber: 1,
      versions: [
        new ArtifactVersion({
          artifactId: mockArtifactId,
          versionNumber: 1,
          content:
            '<p>Kontaktieren Sie {{pii:PERSON_NAME_1}} unter {{pii:EMAIL_ADDRESS_1}}</p>',
          authorType: AuthorType.ASSISTANT,
        }),
      ],
    });

    artifactsRepository.findByIdWithVersions.mockResolvedValue(artifact);
    documentExportPort.exportToDocx.mockResolvedValue(Buffer.from('docx'));
    getThreadPiiMasksUseCase.execute.mockResolvedValue([
      new ThreadPiiMask({
        threadId: mockThreadId,
        category: PiiCategory.PERSON_NAME,
        maskIndex: 1,
        value: 'Max Mustermann',
      }),
      new ThreadPiiMask({
        threadId: mockThreadId,
        category: PiiCategory.EMAIL_ADDRESS,
        maskIndex: 1,
        value: 'max@example.de',
      }),
    ]);

    await useCase.execute(
      new ExportArtifactCommand({ artifactId: mockArtifactId, format: 'docx' }),
    );

    expect(getThreadPiiMasksUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({ threadId: mockThreadId }),
    );
    expect(documentExportPort.exportToDocx).toHaveBeenCalledWith(
      '<p>Kontaktieren Sie Max Mustermann unter max@example.de</p>',
      undefined,
      unspecifiedTypography,
    );
  });

  it('should leave content unchanged when the thread has no PII masks', async () => {
    const artifact = createArtifact();
    artifactsRepository.findByIdWithVersions.mockResolvedValue(artifact);
    documentExportPort.exportToDocx.mockResolvedValue(Buffer.from('docx'));
    getThreadPiiMasksUseCase.execute.mockResolvedValue([]);

    await useCase.execute(
      new ExportArtifactCommand({ artifactId: mockArtifactId, format: 'docx' }),
    );

    expect(documentExportPort.exportToDocx).toHaveBeenCalledWith(
      '<p>Meeting notes content</p>',
      undefined,
      unspecifiedTypography,
    );
  });

  it('should export PDF with letterhead without continuation page when not set', async () => {
    const artifact = createArtifact({ letterheadId: mockLetterheadId });
    const letterhead = new Letterhead({
      id: mockLetterheadId,
      orgId: mockOrgId,
      name: 'Simple Letterhead',
      firstPageStoragePath: 'letterheads/org1/lh2/first-page.pdf',
      continuationPageStoragePath: null,
      firstPageMargins: { top: 40, right: 20, bottom: 20, left: 20 },
      continuationPageMargins: { top: 20, right: 20, bottom: 20, left: 20 },
    });
    const firstPageBuf = Buffer.from('%PDF-first-only');
    const pdfBuffer = Buffer.from('fake-pdf');

    artifactsRepository.findByIdWithVersions.mockResolvedValue(artifact);
    findLetterheadUseCase.execute.mockResolvedValue(letterhead);
    downloadObjectUseCase.execute.mockResolvedValueOnce(
      createBufferStream(firstPageBuf),
    );
    documentExportPort.exportToPdf.mockResolvedValue(pdfBuffer);

    const command = new ExportArtifactCommand({
      artifactId: mockArtifactId,
      format: 'pdf',
    });

    await useCase.execute(command);

    expect(downloadObjectUseCase.execute).toHaveBeenCalledTimes(1);
    expect(documentExportPort.exportToPdf).toHaveBeenCalledWith(
      '<p>Meeting notes content</p>',
      expect.objectContaining({
        firstPagePdf: firstPageBuf,
        continuationPagePdf: undefined,
      }),
      unspecifiedTypography,
      undefined,
    );
  });

  describe('spreadsheet export', () => {
    function createSpreadsheetArtifact(
      content?: string,
      currentVersionNumber = 1,
      versions?: ArtifactVersion[],
    ): SpreadsheetArtifact {
      return new SpreadsheetArtifact({
        id: mockArtifactId,
        threadId: mockThreadId,
        userId: mockUserId,
        title: 'Budget 2026',
        currentVersionNumber,
        versions: versions ?? [
          new ArtifactVersion({
            artifactId: mockArtifactId,
            versionNumber: 1,
            content:
              content ??
              JSON.stringify({
                format: SPREADSHEET_CONTENT_FORMAT,
                columns: ['Item', 'Amount'],
                rows: [['Rent', 1200]],
              }),
            authorType: AuthorType.ASSISTANT,
          }),
        ],
      });
    }

    it('should export a spreadsheet as XLSX with parsed data and correct mime type', async () => {
      artifactsRepository.findByIdWithVersions.mockResolvedValue(
        createSpreadsheetArtifact(),
      );
      spreadsheetExportPort.exportToXlsx.mockResolvedValue(
        Buffer.from('xlsx-content'),
      );

      const result = await useCase.execute(
        new ExportArtifactCommand({
          artifactId: mockArtifactId,
          format: 'xlsx',
        }),
      );

      expect(spreadsheetExportPort.exportToXlsx).toHaveBeenCalledWith(
        expect.objectContaining({
          grid: {
            format: SPREADSHEET_CONTENT_FORMAT,
            columns: ['Item', 'Amount'],
            rows: [['Rent', 1200]],
          },
          formulaCells: [[false, false]],
        }),
      );
      expect(result.fileName).toBe('Budget 2026.xlsx');
      expect(result.mimeType).toBe(
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
    });

    it('should export a spreadsheet as CSV with correct mime type', async () => {
      artifactsRepository.findByIdWithVersions.mockResolvedValue(
        createSpreadsheetArtifact(),
      );
      spreadsheetExportPort.exportToCsv.mockResolvedValue(
        'Item,Amount\nRent,1200',
      );

      const result = await useCase.execute(
        new ExportArtifactCommand({
          artifactId: mockArtifactId,
          format: 'csv',
        }),
      );

      expect(result.fileName).toBe('Budget 2026.csv');
      expect(result.mimeType).toBe('text/csv');
      expect(result.buffer.toString('utf8')).toBe('Item,Amount\nRent,1200');
    });

    it('should export a requested historical spreadsheet version', async () => {
      const oldContent = JSON.stringify({
        format: SPREADSHEET_CONTENT_FORMAT,
        columns: ['Item', 'Amount'],
        rows: [['Old rent', 1000]],
      });
      const currentContent = JSON.stringify({
        format: SPREADSHEET_CONTENT_FORMAT,
        columns: ['Item', 'Amount'],
        rows: [['Current rent', 1200]],
      });
      const artifact = createSpreadsheetArtifact(undefined, 2, [
        new ArtifactVersion({
          artifactId: mockArtifactId,
          versionNumber: 1,
          content: oldContent,
          authorType: AuthorType.ASSISTANT,
        }),
        new ArtifactVersion({
          artifactId: mockArtifactId,
          versionNumber: 2,
          content: currentContent,
          authorType: AuthorType.USER,
          authorId: mockUserId,
        }),
      ]);
      artifactsRepository.findByIdWithVersions.mockResolvedValue(artifact);
      spreadsheetExportPort.exportToXlsx.mockResolvedValue(Buffer.from('x'));

      await useCase.execute(
        new ExportArtifactCommand({
          artifactId: mockArtifactId,
          format: 'xlsx',
          versionNumber: 1,
        }),
      );

      expect(spreadsheetExportPort.exportToXlsx).toHaveBeenCalledWith({
        grid: {
          format: SPREADSHEET_CONTENT_FORMAT,
          columns: ['Item', 'Amount'],
          rows: [['Old rent', 1000]],
        },
        formulaCells: [[false, false]],
      });
    });

    it('should reject xlsx export of a document artifact', async () => {
      artifactsRepository.findByIdWithVersions.mockResolvedValue(
        createArtifact(),
      );

      await expect(
        useCase.execute(
          new ExportArtifactCommand({
            artifactId: mockArtifactId,
            format: 'xlsx',
          }),
        ),
      ).rejects.toThrow(ArtifactNotExportableError);
      expect(spreadsheetExportPort.exportToXlsx).not.toHaveBeenCalled();
    });

    it('should reject pdf export of a spreadsheet artifact', async () => {
      artifactsRepository.findByIdWithVersions.mockResolvedValue(
        createSpreadsheetArtifact(),
      );

      await expect(
        useCase.execute(
          new ExportArtifactCommand({
            artifactId: mockArtifactId,
            format: 'pdf',
          }),
        ),
      ).rejects.toThrow(ArtifactNotExportableError);
      expect(documentExportPort.exportToPdf).not.toHaveBeenCalled();
    });

    it('should de-anonymize PII per cell, preserving numbers and JSON validity for quote-containing values', async () => {
      const content = JSON.stringify({
        format: SPREADSHEET_CONTENT_FORMAT,
        columns: ['Kontakt {{pii:PERSON_NAME_1}}', 'Betrag'],
        rows: [
          ['{{pii:PERSON_NAME_1}}', 1200],
          ['{{pii:EMAIL_ADDRESS_1}}', null],
        ],
      });
      artifactsRepository.findByIdWithVersions.mockResolvedValue(
        createSpreadsheetArtifact(content),
      );
      spreadsheetExportPort.exportToXlsx.mockResolvedValue(Buffer.from('x'));
      getThreadPiiMasksUseCase.execute.mockResolvedValue([
        new ThreadPiiMask({
          threadId: mockThreadId,
          category: PiiCategory.PERSON_NAME,
          maskIndex: 1,
          value: 'Mustermann, "Max"',
        }),
        new ThreadPiiMask({
          threadId: mockThreadId,
          category: PiiCategory.EMAIL_ADDRESS,
          maskIndex: 1,
          value: 'max@example.de',
        }),
      ]);

      await useCase.execute(
        new ExportArtifactCommand({
          artifactId: mockArtifactId,
          format: 'xlsx',
        }),
      );

      expect(spreadsheetExportPort.exportToXlsx).toHaveBeenCalledWith({
        grid: {
          format: SPREADSHEET_CONTENT_FORMAT,
          columns: ['Kontakt Mustermann, "Max"', 'Betrag'],
          rows: [
            ['Mustermann, "Max"', 1200],
            ['max@example.de', null],
          ],
        },
        formulaCells: [
          [false, false],
          [false, false],
        ],
      });
    });

    it('should preserve original formula provenance after de-anonymization', async () => {
      const content = JSON.stringify({
        format: SPREADSHEET_CONTENT_FORMAT,
        columns: ['Note', 'Total'],
        rows: [['{{pii:PERSON_NAME_1}}', '=SUM(1,2)']],
      });
      artifactsRepository.findByIdWithVersions.mockResolvedValue(
        createSpreadsheetArtifact(content),
      );
      spreadsheetExportPort.exportToXlsx.mockResolvedValue(Buffer.from('x'));
      getThreadPiiMasksUseCase.execute.mockResolvedValue([
        new ThreadPiiMask({
          threadId: mockThreadId,
          category: PiiCategory.PERSON_NAME,
          maskIndex: 1,
          value: '=SUM(9,9)',
        }),
      ]);

      await useCase.execute(
        new ExportArtifactCommand({
          artifactId: mockArtifactId,
          format: 'xlsx',
        }),
      );

      expect(spreadsheetExportPort.exportToXlsx).toHaveBeenCalledWith({
        grid: {
          format: SPREADSHEET_CONTENT_FORMAT,
          columns: ['Note', 'Total'],
          rows: [['=SUM(9,9)', '=SUM(1,2)']],
        },
        formulaCells: [[false, true]],
      });
    });
  });
});
