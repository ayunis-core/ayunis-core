import { randomUUID } from 'crypto';
import type { UUID } from 'crypto';
import type { ConfigType } from '@nestjs/config';
import { createLoggerMock } from 'src/common/testing/logger.mock';
import type transcriptionConfig from 'src/config/transcription.config';
import { PermittedEmbeddingModelNotFoundForOrgError } from 'src/domain/models/application/models.errors';
import { TooManyPagesError } from 'src/domain/retrievers/file-retrievers/application/file-retriever.errors';
import { UnexpectedSourceError } from 'src/domain/sources/application/sources.errors';
import { CheckSourceFileAcceptanceUseCase } from 'src/domain/sources/application/use-cases/check-source-file-acceptance/check-source-file-acceptance.use-case';
import { SourceCreator } from 'src/domain/sources/domain/source-creator.enum';
import type { Source } from 'src/domain/sources/domain/source.entity';
import { ThreadSourceLimitExceededError } from 'src/domain/threads/application/threads.errors';
import type {
  AddFileSourceToThreadCommand,
  InMemoryFile,
} from 'src/domain/threads/application/use-cases/add-file-source-to-thread/add-file-source-to-thread.command';
import type { AddFileSourceToThreadUseCase } from 'src/domain/threads/application/use-cases/add-file-source-to-thread/add-file-source-to-thread.use-case';
import { McpFileImportService } from './mcp-file-import.service';

const PDF_LIMIT_BYTES = 1_000;
const PDF_BYTES = Buffer.from('%PDF-1.7 Antrag auf Baugenehmigung');

describe('McpFileImportService', () => {
  const threadId = randomUUID();
  let addFileSource: jest.Mock<
    Promise<Source[]>,
    [AddFileSourceToThreadCommand]
  >;
  let service: McpFileImportService;

  beforeEach(() => {
    createLoggerMock();
    addFileSource = jest.fn<Promise<Source[]>, [AddFileSourceToThreadCommand]>(
      () => Promise.resolve([{ id: randomUUID() } as Source]),
    );
    service = new McpFileImportService(
      new CheckSourceFileAcceptanceUseCase(
        { maxUploadBytes: 25 * 1024 * 1024 } as ConfigType<
          typeof transcriptionConfig
        >,
        { pdfMaxBytes: PDF_LIMIT_BYTES },
      ),
      { execute: addFileSource } as unknown as AddFileSourceToThreadUseCase,
    );
  });

  function importedFile(): InMemoryFile {
    return addFileSource.mock.calls[0][0].file as InMemoryFile;
  }

  it('imports a PDF as a system source of the thread from its decoded bytes, named after the resource URI', async () => {
    const sourceId: UUID = randomUUID();
    addFileSource.mockResolvedValue([{ id: sourceId } as Source]);

    const line = await service.import(
      {
        blob: PDF_BYTES.toString('base64'),
        mimeType: 'application/pdf',
        uri: 'webdav://dms.vogtlandkreis.de/Bauamt/Antrag%20123.pdf',
      },
      1,
      threadId,
    );

    expect(line).toBe(
      `File "Antrag 123.pdf" is being imported as source ${sourceId} and will be readable with the source tools shortly.`,
    );
    const command = addFileSource.mock.calls[0][0];
    expect(command.threadId).toBe(threadId);
    expect(command.createdBy).toBe(SourceCreator.SYSTEM);
    expect(importedFile().data.equals(PDF_BYTES)).toBe(true);
  });

  it('names a file without a name in its URI after its position, with the extension of its MIME type so the pipeline types it', async () => {
    const line = await service.import(
      { blob: PDF_BYTES.toString('base64'), mimeType: 'application/pdf' },
      2,
      threadId,
    );

    expect(importedFile().originalname).toBe('MCP file 2.pdf');
    expect(line).toContain('File "MCP file 2.pdf"');
  });

  it('treats a text/plain file without extension as a text file, as a chat upload of a .txt', async () => {
    await service.import(
      {
        blob: Buffer.from('Protokoll').toString('base64'),
        mimeType: 'text/plain; charset=utf-8',
        uri: 'files://protokolle/sitzung-12',
      },
      1,
      threadId,
    );

    expect(importedFile().originalname).toBe('sitzung-12.txt');
  });

  it('points the model to code execution for a workbook and names every sheet source', async () => {
    const [first, second] = [randomUUID(), randomUUID()];
    addFileSource.mockResolvedValue([
      { id: first } as Source,
      { id: second } as Source,
    ]);

    const line = await service.import(
      {
        blob: Buffer.from('xlsx').toString('base64'),
        mimeType:
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        uri: 'files://haushalt/Haushalt_2026.xlsx',
      },
      1,
      threadId,
    );

    expect(line).toBe(
      `File "Haushalt_2026.xlsx" is being imported as sources ${first}, ${second} and will be usable with code execution shortly.`,
    );
  });

  it.each([
    ['an image', 'image/png', 'files://scans/bescheid.png', 'image/png'],
    [
      'an archive',
      'application/zip',
      'files://akten/akte.zip',
      'application/zip',
    ],
    ['a file of unknown type', undefined, 'files://akten/akte.bin', '.bin'],
  ])(
    'tells the model %s is not supported and creates nothing',
    async (_kind, mimeType, uri, shownType) => {
      const line = await service.import(
        { blob: Buffer.from('binary').toString('base64'), mimeType, uri },
        1,
        threadId,
      );

      expect(line).toMatch(
        new RegExp(
          `^File ".+" \\(${shownType.replace('.', '\\.')}\\) is not supported`,
        ),
      );
      expect(addFileSource).not.toHaveBeenCalled();
    },
  );

  it('rejects a file over its upload size limit without creating anything', async () => {
    const line = await service.import(
      {
        blob: Buffer.alloc(PDF_LIMIT_BYTES + 1).toString('base64'),
        mimeType: 'application/pdf',
        uri: 'files://akten/gross.pdf',
      },
      1,
      threadId,
    );

    expect(line).toMatch(
      /^File "gross\.pdf" was not imported: .* exceeds the size limit/,
    );
    expect(addFileSource).not.toHaveBeenCalled();
  });

  it('accepts a file exactly at its size limit', async () => {
    await service.import(
      {
        blob: Buffer.alloc(PDF_LIMIT_BYTES).toString('base64'),
        mimeType: 'application/pdf',
      },
      1,
      threadId,
    );

    expect(addFileSource).toHaveBeenCalled();
  });

  it.each([
    [
      'a full thread',
      new ThreadSourceLimitExceededError(20),
      'Cannot add more than 20 sources to a thread',
    ],
    [
      'too many PDF pages',
      new TooManyPagesError({ pageCount: 400, maxPages: 300 }),
      'This document has 400 pages; the maximum is 300',
    ],
    [
      'a missing embedding model',
      new PermittedEmbeddingModelNotFoundForOrgError(randomUUID()),
      'no embedding model is available to index it',
    ],
  ])(
    'turns %s into a line naming the file and the reason instead of a tool error',
    async (_guard, error, reason) => {
      addFileSource.mockRejectedValue(error);

      const line = await service.import(
        {
          blob: PDF_BYTES.toString('base64'),
          mimeType: 'application/pdf',
          uri: 'files://akten/antrag.pdf',
        },
        1,
        threadId,
      );

      expect(line).toBe(`File "antrag.pdf" was not imported: ${reason}.`);
    },
  );

  it('gives a generic line for an unexpected failure without exposing its details', async () => {
    addFileSource.mockRejectedValue(
      new UnexpectedSourceError('connection to minio:9000 refused'),
    );

    const line = await service.import(
      {
        blob: PDF_BYTES.toString('base64'),
        mimeType: 'application/pdf',
        uri: 'files://akten/antrag.pdf',
      },
      1,
      threadId,
    );

    expect(line).toBe('File "antrag.pdf" could not be imported.');
  });
});
