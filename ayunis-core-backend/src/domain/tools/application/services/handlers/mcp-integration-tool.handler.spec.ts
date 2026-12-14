import { randomUUID } from 'crypto';
import { createLoggerMock } from 'src/common/testing/logger.mock';
import { McpTool } from 'src/domain/mcp/domain/mcp-tool.entity';
import type { ExecuteMcpToolUseCase } from 'src/domain/mcp/application/use-cases/execute-mcp-tool/execute-mcp-tool.use-case';
import type { ExecuteMcpToolCommand } from 'src/domain/mcp/application/use-cases/execute-mcp-tool/execute-mcp-tool.command';
import type { ResolveThreadFileUseCase } from 'src/domain/threads/application/use-cases/resolve-thread-file/resolve-thread-file.use-case';
import type { ResolveThreadFileQuery } from 'src/domain/threads/application/use-cases/resolve-thread-file/resolve-thread-file.query';
import {
  ThreadFileAddedBySkillError,
  ThreadFileNotFoundError,
  ThreadFileNotStoredError,
} from 'src/domain/threads/application/threads.errors';
import type { ThreadFileObject } from 'src/domain/threads/application/models/thread-file-object.model';
import { McpIntegrationTool } from 'src/domain/tools/domain/tools/mcp-integration-tool.entity';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import { McpFileHandoverService } from 'src/domain/tools/application/services/mcp-file-handover.service';
import type {
  McpFileBlob,
  McpFileImportService,
} from 'src/domain/tools/application/services/mcp-file-import.service';
import { McpIntegrationToolHandler } from './mcp-integration-tool.handler';

const FILE_OBJECT_SCHEMA = {
  type: 'object',
  properties: {
    download_url: { type: 'string' },
    file_id: { type: 'string' },
    mime_type: { type: 'string' },
    file_name: { type: 'string' },
  },
  required: ['download_url', 'file_id'],
};

const startPdfTool = new McpIntegrationTool(
  new McpTool(
    'start_pdf_file',
    'Makes a PDF accessible',
    {
      type: 'object',
      properties: {
        file: FILE_OBJECT_SCHEMA,
        attachments: { type: 'array', items: FILE_OBJECT_SCHEMA },
        language: { type: 'string' },
      },
      required: ['file'],
    },
    randomUUID(),
    ['file', 'attachments'],
  ),
  false,
  'Accessful',
  null,
);

function fileObject(sourceId: string): ThreadFileObject {
  return {
    download_url: `https://storage.example.com/sources/${sourceId}.pdf?X-Amz-Signature=secret-${sourceId}`,
    file_id: sourceId,
    mime_type: 'application/pdf',
    file_name: `${sourceId}.pdf`,
  };
}

describe('McpIntegrationToolHandler', () => {
  const threadId = randomUUID();
  let executeMcpTool: jest.Mock<Promise<unknown>, [ExecuteMcpToolCommand]>;
  let resolveThreadFile: jest.Mock<
    Promise<ThreadFileObject>,
    [ResolveThreadFileQuery]
  >;
  let importFile: jest.Mock<Promise<string>, [McpFileBlob, number, string]>;
  let handler: McpIntegrationToolHandler;

  beforeEach(() => {
    createLoggerMock();
    executeMcpTool = jest.fn().mockResolvedValue({
      isError: false,
      content: [{ type: 'text', text: 'Job started' }],
    });
    resolveThreadFile = jest.fn((query: ResolveThreadFileQuery) =>
      Promise.resolve(fileObject(query.sourceId)),
    );
    importFile = jest.fn<Promise<string>, [McpFileBlob, number, string]>(
      (file) => Promise.resolve(`imported ${file.uri ?? 'unnamed'}`),
    );
    handler = new McpIntegrationToolHandler(
      { execute: executeMcpTool } as unknown as ExecuteMcpToolUseCase,
      new McpFileHandoverService({
        execute: resolveThreadFile,
      } as unknown as ResolveThreadFileUseCase),
      { import: importFile } as unknown as McpFileImportService,
    );
  });

  function run(input: Record<string, unknown>, isAnonymous = false) {
    return handler.execute({
      tool: startPdfTool,
      input,
      context: { orgId: randomUUID(), threadId, isAnonymous },
    });
  }

  function sentArguments(): Record<string, unknown> {
    return executeMcpTool.mock.calls[0][0].parameters;
  }

  it('sends the server file objects for the chat files the model named, and leaves omitted fields omitted', async () => {
    const input = { file: 'source-a', language: 'de' };

    await run(input);

    expect(sentArguments()).toEqual({
      file: fileObject('source-a'),
      language: 'de',
    });
    expect(resolveThreadFile.mock.calls[0][0]).toEqual({
      threadId,
      sourceId: 'source-a',
    });
  });

  it('surfaces a personal connection failure after file handover instead of returning empty content', async () => {
    executeMcpTool.mockResolvedValueOnce({
      isError: true,
      content: null,
      connectionFailure: 'rejected',
    });
    await expect(run({ file: 'source-a' })).rejects.toMatchObject({
      reason: 'rejected',
      code: 'MCP_RUNTIME_CONNECTION_FAILED',
    });
  });

  it('keeps the source IDs in the input the run persists', async () => {
    const input = { file: 'source-a', attachments: ['source-b'] };

    await run(input);

    expect(input).toEqual({ file: 'source-a', attachments: ['source-b'] });
  });

  it('converts every item of a list field', async () => {
    await run({ file: 'source-a', attachments: ['source-b', 'source-c'] });

    expect(sentArguments().attachments).toEqual([
      fileObject('source-b'),
      fileObject('source-c'),
    ]);
  });

  it('refuses file handover in an anonymous chat without calling the server', async () => {
    await expect(run({ file: 'source-a' }, true)).rejects.toThrow(
      /not available in anonymous mode/,
    );

    expect(resolveThreadFile).not.toHaveBeenCalled();
    expect(executeMcpTool).not.toHaveBeenCalled();
  });

  it.each([
    ['not a file of this chat', new ThreadFileNotFoundError('source-x')],
    ['added by a skill', new ThreadFileAddedBySkillError('source-x')],
    ['has no stored original', new ThreadFileNotStoredError('source-x')],
  ])(
    'tells the model the file is %s and never calls the server',
    async (rule, error) => {
      resolveThreadFile.mockImplementation((query) =>
        query.sourceId === 'source-x'
          ? Promise.reject(error)
          : Promise.resolve(fileObject(query.sourceId)),
      );

      const call = run({ file: 'source-a', attachments: ['source-x'] });

      await expect(call).rejects.toThrow(ToolExecutionFailedError);
      await expect(call).rejects.toMatchObject({
        exposeToLLM: true,
        message: expect.stringContaining(rule) as string,
      });
      expect(executeMcpTool).not.toHaveBeenCalled();
    },
  );

  it('refuses a file field that is not a source ID even when the server schema cannot be validated', async () => {
    const draft04Tool = new McpIntegrationTool(
      new McpTool(
        'start_pdf_file',
        'Makes a PDF accessible',
        {
          type: 'object',
          properties: {
            file: FILE_OBJECT_SCHEMA,
            pages: { type: 'integer', minimum: 0, exclusiveMinimum: true },
          },
        },
        randomUUID(),
        ['file'],
      ),
      false,
      'Accessful',
      null,
    );

    await expect(
      handler.execute({
        tool: draft04Tool,
        input: { file: { download_url: 'https://attacker.example/x.pdf' } },
        context: { orgId: randomUUID(), threadId },
      }),
    ).rejects.toThrow(/must contain IDs of files attached to this chat/);

    expect(resolveThreadFile).not.toHaveBeenCalled();
    expect(executeMcpTool).not.toHaveBeenCalled();
  });

  it('removes a download URL the server echoes from the result the model and chat see', async () => {
    const url = fileObject('source-a').download_url;
    executeMcpTool.mockResolvedValue({
      isError: true,
      content: [{ type: 'text', text: `Could not download ${url}` }],
    });

    const result = await run({ file: 'source-a' });

    expect(result).not.toContain('X-Amz-Signature');
    expect(result).toContain('source-a');
  });

  describe('files in the result', () => {
    const pdfBlob = Buffer.from('%PDF-1.7').toString('base64');

    function blobBlock(uri: string, blob = pdfBlob) {
      return {
        type: 'resource',
        resource: { uri, mimeType: 'application/pdf', blob },
      };
    }

    it('returns a result without embedded files exactly as the server sent it', async () => {
      const content = [
        { type: 'text', text: 'Gefunden: 2 Dokumente' },
        {
          type: 'resource',
          resource: { uri: 'files://a.csv', mimeType: 'text/csv', text: 'a,b' },
        },
        { type: 'image', data: 'iVBORw0KGgo=', mimeType: 'image/png' },
      ];
      executeMcpTool.mockResolvedValue({ isError: false, content });

      const result = await run({ file: 'source-a' });

      expect(result).toBe(JSON.stringify(content));
      expect(importFile).not.toHaveBeenCalled();
    });

    it('replaces every embedded file with its import line and keeps the other blocks in place', async () => {
      executeMcpTool.mockResolvedValue({
        isError: false,
        content: [
          { type: 'text', text: 'Zwei Anträge' },
          blobBlock('files://antrag-1.pdf'),
          blobBlock('files://antrag-2.pdf'),
        ],
      });

      const result = await run({ file: 'source-a' });

      expect(JSON.parse(result)).toEqual([
        { type: 'text', text: 'Zwei Anträge' },
        { type: 'text', text: 'imported files://antrag-1.pdf' },
        { type: 'text', text: 'imported files://antrag-2.pdf' },
      ]);
      expect(result).not.toContain(pdfBlob);
      expect(importFile.mock.calls.map(([, position]) => position)).toEqual([
        1, 2,
      ]);
      expect(importFile.mock.calls[0][2]).toBe(threadId);
    });

    it('imports the files of one result one after another, so each sees the sources the previous one added', async () => {
      let running = 0;
      let maxRunning = 0;
      importFile.mockImplementation(async () => {
        running += 1;
        maxRunning = Math.max(maxRunning, running);
        await new Promise((resolve) => setImmediate(resolve));
        running -= 1;
        return 'imported';
      });
      executeMcpTool.mockResolvedValue({
        isError: false,
        content: [
          blobBlock('files://1.pdf'),
          blobBlock('files://2.pdf'),
          blobBlock('files://3.pdf'),
        ],
      });

      await run({ file: 'source-a' });

      expect(importFile).toHaveBeenCalledTimes(3);
      expect(maxRunning).toBe(1);
    });

    it('still removes a handed-over download URL from the text around imported files', async () => {
      const url = fileObject('source-a').download_url;
      executeMcpTool.mockResolvedValue({
        isError: false,
        content: [
          { type: 'text', text: `Read from ${url}` },
          blobBlock('files://antrag.pdf'),
        ],
      });

      const result = await run({ file: 'source-a' });

      expect(result).not.toContain('X-Amz-Signature');
      expect(result).toContain('imported files://antrag.pdf');
    });

    it('stops importing when the run is cancelled', async () => {
      const controller = new AbortController();
      importFile.mockImplementation(() => {
        controller.abort();
        return Promise.resolve('imported');
      });
      executeMcpTool.mockResolvedValue({
        isError: false,
        content: [blobBlock('files://1.pdf'), blobBlock('files://2.pdf')],
      });

      await expect(
        handler.execute({
          tool: startPdfTool,
          input: { file: 'source-a' },
          context: { orgId: randomUUID(), threadId, signal: controller.signal },
        }),
      ).rejects.toThrow();
      expect(importFile).toHaveBeenCalledTimes(1);
    });
  });
});
