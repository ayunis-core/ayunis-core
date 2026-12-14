import { randomUUID } from 'crypto';
import type { ConfigType } from '@nestjs/config';
import { createLoggerMock } from 'src/common/testing/logger.mock';
import type transcriptionConfig from 'src/config/transcription.config';
import { McpResource } from 'src/domain/mcp/domain/mcp-resource.entity';
import type { RetrieveMcpResourceUseCase } from 'src/domain/mcp/application/use-cases/retrieve-mcp-resource/retrieve-mcp-resource.use-case';
import { TooManyPagesError } from 'src/domain/retrievers/file-retrievers/application/file-retriever.errors';
import { CheckSourceFileAcceptanceUseCase } from 'src/domain/sources/application/use-cases/check-source-file-acceptance/check-source-file-acceptance.use-case';
import type { CreateCSVDataSourceCommand } from 'src/domain/sources/application/use-cases/create-data-source/create-data-source.command';
import type { CreateDataSourceUseCase } from 'src/domain/sources/application/use-cases/create-data-source/create-data-source.use-case';
import type { Source } from 'src/domain/sources/domain/source.entity';
import { ThreadSourceLimitExceededError } from 'src/domain/threads/application/threads.errors';
import type { AddFileSourceToThreadCommand } from 'src/domain/threads/application/use-cases/add-file-source-to-thread/add-file-source-to-thread.command';
import type { AddFileSourceToThreadUseCase } from 'src/domain/threads/application/use-cases/add-file-source-to-thread/add-file-source-to-thread.use-case';
import type { AddSourceToThreadUseCase } from 'src/domain/threads/application/use-cases/add-source-to-thread/add-source-to-thread.use-case';
import type { FindThreadUseCase } from 'src/domain/threads/application/use-cases/find-thread/find-thread.use-case';
import { McpFileImportService } from 'src/domain/tools/application/services/mcp-file-import.service';
import { McpIntegrationResource } from 'src/domain/tools/domain/tools/mcp-integration-resource.entity';
import { McpIntegrationResourceHandler } from './mcp-integration-resource.handler';

type ReadResult = Awaited<ReturnType<RetrieveMcpResourceUseCase['execute']>>;

const DOCX_MIME_TYPE =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const DOCX_BLOB = Buffer.from('PK\u0003\u0004 Bescheid').toString('base64');
const PDF_BLOB = Buffer.from('%PDF-1.7 Antrag').toString('base64');

const resourceTool = new McpIntegrationResource(
  new McpResource({
    uri: 'webdav://dms/{path}',
    name: 'document',
    integrationId: randomUUID(),
  }),
  false,
  'DMS',
  null,
);

describe('McpIntegrationResourceHandler', () => {
  const threadId = randomUUID();
  let readResource: jest.Mock<Promise<ReadResult>>;
  let addFileSource: jest.Mock<
    Promise<Source[]>,
    [AddFileSourceToThreadCommand]
  >;
  let createDataSource: jest.Mock<
    Promise<Source>,
    [CreateCSVDataSourceCommand]
  >;
  let handler: McpIntegrationResourceHandler;

  beforeEach(() => {
    createLoggerMock();
    readResource = jest.fn<Promise<ReadResult>, []>();
    addFileSource = jest.fn<Promise<Source[]>, [AddFileSourceToThreadCommand]>(
      () => Promise.resolve([{ id: randomUUID() } as Source]),
    );
    createDataSource = jest.fn<Promise<Source>, [CreateCSVDataSourceCommand]>(
      () => Promise.resolve({ id: randomUUID() } as Source),
    );
    handler = new McpIntegrationResourceHandler(
      { execute: readResource } as unknown as RetrieveMcpResourceUseCase,
      { execute: createDataSource } as unknown as CreateDataSourceUseCase,
      { execute: jest.fn() } as unknown as AddSourceToThreadUseCase,
      {
        execute: jest.fn().mockResolvedValue({ thread: { id: threadId } }),
      } as unknown as FindThreadUseCase,
      new McpFileImportService(
        new CheckSourceFileAcceptanceUseCase(
          { maxUploadBytes: 25 * 1024 * 1024 } as ConfigType<
            typeof transcriptionConfig
          >,
          { pdfMaxBytes: 10 * 1024 * 1024 },
        ),
        { execute: addFileSource } as unknown as AddFileSourceToThreadUseCase,
      ),
    );
  });

  function read(contents: ReadResult['contents'], signal?: AbortSignal) {
    readResource.mockResolvedValue({ contents });
    return handler.execute({
      tool: resourceTool,
      input: { resourceUri: 'webdav://dms/Bauamt' },
      context: { orgId: randomUUID(), threadId, signal },
    });
  }

  it('returns a text resource exactly as before', async () => {
    const result = await read([
      { uri: 'webdav://dms/a.txt', mimeType: 'text/plain', text: 'Protokoll' },
      { uri: 'webdav://dms/b.txt', mimeType: 'text/plain', text: 'Anhang' },
    ]);

    expect(result).toBe(JSON.stringify('Protokoll'));
    expect(addFileSource).not.toHaveBeenCalled();
  });

  it('still imports a text CSV resource synchronously as a data source', async () => {
    const result = await read([
      {
        uri: 'webdav://dms/haushalt.csv',
        mimeType: 'text/csv',
        text: 'Posten,Betrag\nStraßen,1200',
      },
    ]);

    expect(result).toMatch(/^CSV resource imported as data source with ID /);
    expect(createDataSource.mock.calls[0][0].data).toEqual({
      headers: ['Posten', 'Betrag'],
      rows: [['Straßen', '1200']],
    });
    expect(addFileSource).not.toHaveBeenCalled();
  });

  it.each([
    ['a DOCX', 'Bescheid.docx', DOCX_MIME_TYPE, DOCX_BLOB],
    ['a PDF', 'Antrag.pdf', 'application/pdf', PDF_BLOB],
  ])(
    'imports %s blob as a thread source and returns its import line instead of base64',
    async (_kind, fileName, mimeType, blob) => {
      const sourceId = randomUUID();
      addFileSource.mockResolvedValue([{ id: sourceId } as Source]);

      const result = await read([
        { uri: `webdav://dms/Bauamt/${fileName}`, mimeType, blob },
      ]);

      expect(result).toBe(
        `File "${fileName}" is being imported as source ${sourceId} and will be readable with the source tools shortly.`,
      );
      expect(addFileSource.mock.calls[0][0].threadId).toBe(threadId);
    },
  );

  it.each([
    ['an image', 'scan.png', 'image/png'],
    ['an archive', 'akte.zip', 'application/zip'],
  ])(
    'tells the model %s is not supported, creates nothing and returns no base64',
    async (_kind, fileName, mimeType) => {
      const blob = Buffer.from('binary content').toString('base64');

      const result = await read([
        { uri: `webdav://dms/${fileName}`, mimeType, blob },
      ]);

      expect(result).toBe(
        `File "${fileName}" (${mimeType}) is not supported and was not imported.`,
      );
      expect(addFileSource).not.toHaveBeenCalled();
    },
  );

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
  ])(
    'turns %s into a line for that file and still imports the next one',
    async (_guard, error, reason) => {
      const sourceId = randomUUID();
      addFileSource
        .mockRejectedValueOnce(error)
        .mockResolvedValueOnce([{ id: sourceId } as Source]);

      const result = await read([
        {
          uri: 'webdav://dms/antrag.pdf',
          mimeType: 'application/pdf',
          blob: PDF_BLOB,
        },
        {
          uri: 'webdav://dms/bescheid.docx',
          mimeType: DOCX_MIME_TYPE,
          blob: DOCX_BLOB,
        },
      ]);

      expect(result.split('\n')).toEqual([
        `File "antrag.pdf" was not imported: ${reason}.`,
        `File "bescheid.docx" is being imported as source ${sourceId} and will be readable with the source tools shortly.`,
      ]);
    },
  );

  it('returns the text of a mixed resource followed by one line per file, numbering unnamed files', async () => {
    const result = await read([
      { uri: 'webdav://dms/', mimeType: 'application/pdf', blob: PDF_BLOB },
      { uri: 'webdav://dms/index.txt', mimeType: 'text/plain', text: 'Akte' },
      { uri: 'webdav://dms/', mimeType: DOCX_MIME_TYPE, blob: DOCX_BLOB },
    ]);

    const lines = result.split('\n');
    expect(lines[0]).toBe(JSON.stringify('Akte'));
    expect(lines[1]).toMatch(/^File "MCP file 1\.pdf" is being imported/);
    expect(lines[2]).toMatch(/^File "MCP file 2\.docx" is being imported/);
    expect(result).not.toContain(PDF_BLOB);
    expect(result).not.toContain(DOCX_BLOB);
  });

  it('stops importing when the run is cancelled', async () => {
    const controller = new AbortController();
    addFileSource.mockImplementation(() => {
      controller.abort();
      return Promise.resolve([{ id: randomUUID() } as Source]);
    });

    await expect(
      read(
        [
          {
            uri: 'webdav://dms/1.pdf',
            mimeType: 'application/pdf',
            blob: PDF_BLOB,
          },
          {
            uri: 'webdav://dms/2.pdf',
            mimeType: 'application/pdf',
            blob: PDF_BLOB,
          },
        ],
        controller.signal,
      ),
    ).rejects.toMatchObject({ name: 'AbortError' });
    expect(addFileSource).toHaveBeenCalledTimes(1);
  });
});
