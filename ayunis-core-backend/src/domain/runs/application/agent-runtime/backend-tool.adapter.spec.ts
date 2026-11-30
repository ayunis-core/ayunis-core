import { McpRuntimeConnectionError } from 'src/domain/mcp/application/mcp-runtime-connection.error';
import { CreateFileTool } from 'src/domain/tools/domain/tools/create-file-tool.entity';
import { RunAbortedError, RunContext } from '@ayunis/agent-runtime';
import type { ToolExecutionContext } from '@ayunis/agent-runtime';
import type { UUID } from 'crypto';
import type { Tool as BackendTool } from 'src/domain/tools/domain/tool.entity';
import type { ExecuteToolUseCase } from 'src/domain/tools/application/use-cases/execute-tool/execute-tool.use-case';
import { BarChartTool } from 'src/domain/tools/domain/tools/bar-chart-tool.entity';
import { LineChartTool } from 'src/domain/tools/domain/tools/line-chart-tool.entity';
import { PieChartTool } from 'src/domain/tools/domain/tools/pie-chart-tool.entity';
import { MapTool } from 'src/domain/tools/domain/tools/map-tool.entity';
import { SendEmailTool } from 'src/domain/tools/domain/tools/send-email-tool.entity';
import { CreateCalendarEventTool } from 'src/domain/tools/domain/tools/create-calendar-event-tool.entity';
import { CreateSkillTool } from 'src/domain/tools/domain/tools/create-skill-tool.entity';
import { EditSkillTool } from 'src/domain/tools/domain/tools/edit-skill-tool.entity';
import { CreateDocumentTool } from 'src/domain/tools/domain/tools/create-document-tool.entity';
import { UpdateDocumentTool } from 'src/domain/tools/domain/tools/update-document-tool.entity';
import { EditDocumentTool } from 'src/domain/tools/domain/tools/edit-document-tool.entity';
import { CreateDiagramTool } from 'src/domain/tools/domain/tools/create-diagram-tool.entity';
import { UpdateDiagramTool } from 'src/domain/tools/domain/tools/update-diagram-tool.entity';
import { CreateSpreadsheetTool } from 'src/domain/tools/domain/tools/create-spreadsheet-tool.entity';
import { UpdateSpreadsheetTool } from 'src/domain/tools/domain/tools/update-spreadsheet-tool.entity';
import { ActivateSkillTool } from 'src/domain/tools/domain/tools/activate-skill-tool.entity';
import { InternetSearchTool } from 'src/domain/tools/domain/tools/internet-search-tool.entity';
import { McpIntegrationTool } from 'src/domain/tools/domain/tools/mcp-integration-tool.entity';
import { McpTool } from 'src/domain/mcp/domain/mcp-tool.entity';
import { OparlSearchTool } from 'src/domain/tools/domain/tools/oparl-search-tool.entity';
import { OparlToolScope } from 'src/domain/tools/domain/tools/oparl-tool-scope';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import { ProviderTimeoutError } from 'src/common/errors/provider.errors';
import type { AnonymizeTextForThreadUseCase } from 'src/domain/thread-pii-masks/application/use-cases/anonymize-text-for-thread/anonymize-text-for-thread.use-case';
import type { AnonymizeTextForThreadCommand } from 'src/domain/thread-pii-masks/application/use-cases/anonymize-text-for-thread/anonymize-text-for-thread.command';
import {
  ThreadPiiMaskAnonymizationError,
  ThreadPiiMaskThreadMissingError,
} from 'src/domain/thread-pii-masks/application/thread-pii-masks.errors';
import { BackendToolAdapter } from './backend-tool.adapter';
import { MAX_ANONYMOUS_TOOL_RESULT_LENGTH } from 'src/domain/runs/application/helpers/limit-tool-result.helper';

const orgId = '323e4567-e89b-12d3-a456-426614174000' as UUID;
const threadId = '123e4567-e89b-12d3-a456-426614174000' as UUID;

function fakeTool(name: string): BackendTool {
  return {
    name,
    description: 'a tool',
    parameters: { type: 'object' },
  } as unknown as BackendTool;
}

function toolCtx(
  isAnonymous = false,
  signal?: AbortSignal,
): ToolExecutionContext {
  return {
    context: RunContext.create({ orgId, threadId, isAnonymous }),
    toolCallId: 'c1',
    signal,
    emit: jest.fn(),
  } as unknown as ToolExecutionContext;
}

describe('BackendToolAdapter', () => {
  let execute: jest.Mock;
  let anonymize: jest.Mock;
  let adapter: BackendToolAdapter;

  beforeEach(() => {
    execute = jest.fn();
    anonymize = jest.fn();
    adapter = new BackendToolAdapter(
      { execute } as unknown as ExecuteToolUseCase,
      { execute: anonymize } as unknown as AnonymizeTextForThreadUseCase,
    );
  });

  it('emits a nonterminal named integration warning when an MCP call loses its connection', async () => {
    execute.mockRejectedValue(new McpRuntimeConnectionError('rejected'));
    const backendTool = new McpIntegrationTool(
      new McpTool('echo', undefined, { type: 'object' }, orgId),
      false,
      'Fynn',
      null,
    );
    const [tool] = adapter.toRuntimeTools([backendTool]);
    const context = toolCtx();
    const result = await tool.execute!({}, context);
    expect(result).toMatchObject({ isError: true });
    expect(context.emit).toHaveBeenCalledWith({
      name: 'mcp_integration_unavailable',
      data: { integrationId: orgId, integrationName: 'Fynn' },
    });
  });

  it('runs an executable tool in-loop and returns its result', async () => {
    execute.mockResolvedValue('42 degrees');

    const [tool] = adapter.toRuntimeTools([fakeTool('get_weather')]);

    expect(tool.execute).toBeDefined();
    const result = await tool.execute!({ city: 'Berlin' }, toolCtx());
    expect(result).toEqual({ result: '42 degrees', isError: false });
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it('passes the run cancel signal to backend tool execution', async () => {
    execute.mockResolvedValue('3 results');
    const controller = new AbortController();
    const [tool] = adapter.toRuntimeTools([fakeTool('internet_search')]);

    await tool.execute!(
      { query: 'Öffnungszeiten Bürgerbüro' },
      { ...toolCtx(), signal: controller.signal },
    );

    expect(execute.mock.calls[0][0].context.signal).toBe(controller.signal);
  });

  it.each([
    new CreateFileTool(),
    new BarChartTool(),
    new LineChartTool(),
    new PieChartTool(),
    new MapTool(),
  ])(
    'acknowledges $name and continues without backend execution',
    async (backendTool) => {
      const [tool] = adapter.toRuntimeTools([backendTool]);

      expect(tool.execute).toBeDefined();
      expect(await tool.execute!({}, toolCtx())).toEqual({
        result: 'Tool has been displayed successfully',
        isError: false,
      });
      expect(execute).not.toHaveBeenCalled();
    },
  );

  it('validates acknowledgement-only chart input', () => {
    const [tool] = adapter.toRuntimeTools([new BarChartTool()]);

    expect(() => tool.validateInput!({ chartTitle: 'Incomplete' })).toThrow(
      /missing required parameter 'xAxis'/,
    );
    expect(execute).not.toHaveBeenCalled();
  });

  it.each([
    new SendEmailTool(),
    new CreateCalendarEventTool(),
    new CreateSkillTool(),
    new EditSkillTool(),
  ])(
    'leaves $name without execute so the current run terminates',
    (backendTool) => {
      const [tool] = adapter.toRuntimeTools([backendTool]);

      expect(tool.execute).toBeUndefined();
    },
  );

  it('sends invalid input of a tool needing approval back to the model instead of asking to confirm it', () => {
    const backendTool = new McpIntegrationTool(
      new McpTool(
        'create_ticket',
        undefined,
        {
          type: 'object',
          properties: { title: { type: 'string' } },
          required: ['title'],
        },
        '423e4567-e89b-12d3-a456-426614174000',
      ),
      false,
      'Rathaus',
      null,
    );

    const [tool] = adapter.toRuntimeTools(
      [backendTool],
      new Set([backendTool.name]),
    );

    expect(tool.needsApproval).toBe(true);
    expect(() => tool.validateInput!({})).toThrow(/title/);
    expect(() =>
      tool.validateInput!({ title: 'Laterne defekt' }),
    ).not.toThrow();
  });

  it('validates terminal widget input before display (AYC-675)', () => {
    const [tool] = adapter.toRuntimeTools([new CreateCalendarEventTool()]);

    expect(tool.validateInput).toBeDefined();
    expect(() =>
      tool.validateInput!({
        title: 'Budget review',
        description: 'Review the proposed budget',
        location: 'Berlin',
        start: 'not-a-date',
        end: '2026-01-31T15:30:00Z',
      }),
    ).toThrow(
      /The tool didn't provide any result due to the following error in tool usage: 'start' must be a valid ISO 8601 date-time/,
    );
    expect(() =>
      tool.validateInput!({
        title: 'Budget review',
        description: 'Review the proposed budget',
        location: 'Berlin',
        start: '2026-01-31T14:30:00Z',
        end: '2026-01-31T15:30:00Z',
      }),
    ).not.toThrow();
  });

  it.each([
    new CreateDocumentTool(),
    new UpdateDocumentTool(),
    new EditDocumentTool(),
    new CreateDiagramTool(),
    new UpdateDiagramTool(),
    new UpdateSpreadsheetTool(),
  ])(
    'executes $name once and returns a display acknowledgement',
    async (backendTool) => {
      execute.mockResolvedValue('raw artifact result');

      const [tool] = adapter.toRuntimeTools([backendTool]);
      const result = await tool.execute!({}, toolCtx());

      expect(result).toEqual({
        result: 'Tool has been displayed successfully',
        isError: false,
      });
      expect(execute).toHaveBeenCalledTimes(1);
    },
  );

  it('returns the create_spreadsheet result with its exact artifact ID', async () => {
    execute.mockResolvedValue(
      'Spreadsheet created successfully. Artifact ID: artifact-id, version: 1',
    );

    const [tool] = adapter.toRuntimeTools([new CreateSpreadsheetTool()]);
    const result = await tool.execute!({}, toolCtx());

    expect(result).toEqual({
      result:
        'Spreadsheet created successfully. Artifact ID: artifact-id, version: 1',
      isError: false,
    });
  });

  it('returns a hybrid tool execution error instead of a display acknowledgement', async () => {
    execute.mockRejectedValue(
      new ToolExecutionFailedError({
        toolName: 'create_document',
        message: 'Document storage is unavailable',
        exposeToLLM: true,
      }),
    );

    const [tool] = adapter.toRuntimeTools([new CreateDocumentTool()]);
    const result = await tool.execute!({}, toolCtx());

    expect(result).toEqual({
      result: expect.stringContaining('Document storage is unavailable'),
      isError: true,
    });
  });

  it('returns executable results up to 200,000 characters', async () => {
    const toolResult = 'x'.repeat(200_000);
    execute.mockResolvedValue(toolResult);

    const [tool] = adapter.toRuntimeTools([fakeTool('search')]);
    const result = await tool.execute!({}, toolCtx());

    expect(result).toEqual({ result: toolResult, isError: false });
  });

  it('leaves non-PII result limiting to the agent runtime', async () => {
    const toolResult = `${'x'.repeat(200_000)}additional content`;
    execute.mockResolvedValue(toolResult);

    const [tool] = adapter.toRuntimeTools([fakeTool('search')]);
    const result = await tool.execute!({}, toolCtx());

    expect(result).toEqual({ result: toolResult, isError: false });
  });

  it('redacts PII tool output and emits masks in anonymous mode', async () => {
    execute.mockResolvedValue('call Jane at 555-1234');
    anonymize.mockResolvedValue({
      anonymizedText: 'call {{pii:PERSON_1}} at {{pii:PHONE_1}}',
      masks: [{ token: '{{pii:PERSON_1}}' }],
    });
    const piiTool = {
      name: 'lookup',
      description: 'lookup',
      parameters: { type: 'object' },
      returnsPii: true,
    } as unknown as BackendTool;
    const emit = jest.fn();
    const ctx = {
      context: RunContext.create({ orgId, threadId, isAnonymous: true }),
      toolCallId: 'c1',
      emit,
    } as unknown as ToolExecutionContext;

    const [tool] = adapter.toRuntimeTools([piiTool]);
    const result = await tool.execute!({}, ctx);

    expect(result).toEqual({
      result: 'call {{pii:PERSON_1}} at {{pii:PHONE_1}}',
      isError: false,
    });
    expect(anonymize).toHaveBeenCalledTimes(1);
    expect(anonymize).toHaveBeenCalledWith(
      expect.objectContaining({
        measurementCaller: { source: 'tool_result' },
      }),
    );
    expect(emit).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'thread_pii_masks' }),
    );
  });

  it('passes public council data from OParl search to the model unmasked in anonymous mode', async () => {
    const councilResult = JSON.stringify({
      results: [{ text: 'Antrag von Erika Muster, Fraktion Grüne Liste' }],
    });
    execute.mockResolvedValue(councilResult);

    const [tool] = adapter.toRuntimeTools([
      new OparlSearchTool(new OparlToolScope([])),
    ]);
    const result = await tool.execute!({ queries: ['Kita'] }, toolCtx(true));

    expect(result).toEqual({ result: councilResult, isError: false });
    expect(anonymize).not.toHaveBeenCalled();
  });

  it('limits PII tool output before anonymization', async () => {
    const retainedResult = 'x'.repeat(MAX_ANONYMOUS_TOOL_RESULT_LENGTH);
    execute.mockResolvedValue(`${retainedResult}discarded`);
    anonymize.mockResolvedValue({
      anonymizedText: 'anonymized result',
      masks: [],
    });
    const piiTool = {
      ...fakeTool('resident_lookup'),
      returnsPii: true,
    } as unknown as BackendTool;

    const [tool] = adapter.toRuntimeTools([piiTool]);
    const result = await tool.execute!({}, toolCtx(true));
    const command = anonymize.mock.calls[0][0] as AnonymizeTextForThreadCommand;

    expect(command.text).toBe(retainedResult);
    expect(result).toEqual({
      result: 'anonymized result\n[result truncated]',
      isError: false,
    });
  });

  it('stops the runtime when PII tool output cannot be anonymized', async () => {
    execute.mockResolvedValue('call Jane at 555-1234');
    anonymize.mockRejectedValue(new Error('anonymizer unavailable'));
    const piiTool = {
      ...fakeTool('lookup'),
      returnsPii: true,
    } as unknown as BackendTool;
    const ctx = {
      context: RunContext.create({ orgId, threadId, isAnonymous: true }),
      toolCallId: 'c1',
      emit: jest.fn(),
    } as unknown as ToolExecutionContext;

    const [tool] = adapter.toRuntimeTools([piiTool]);

    await expect(tool.execute!({}, ctx)).rejects.toMatchObject({
      code: 'ANONYMIZATION_UNAVAILABLE',
    });
  });

  it('aborts the runtime instead of failing when the thread was deleted during redaction', async () => {
    execute.mockResolvedValue('call Jane at 555-1234');
    anonymize.mockRejectedValue(new ThreadPiiMaskThreadMissingError(threadId));
    const piiTool = {
      ...fakeTool('lookup'),
      returnsPii: true,
    } as unknown as BackendTool;
    const ctx = toolCtx(true);

    const [tool] = adapter.toRuntimeTools([piiTool]);

    await expect(tool.execute!({}, ctx)).rejects.toBeInstanceOf(
      RunAbortedError,
    );
    expect(ctx.emit).not.toHaveBeenCalled();
  });

  // `cause` is process-local and the runtime error event serializes details
  // only, so a classified provider failure must ride in `details` to survive
  // to mapRunError and keep the PROVIDER_UNAVAILABLE_* grouping (AYC-654).
  it('serializes a classified anonymize outage into the runtime error details', async () => {
    execute.mockResolvedValue('call Jane at 555-1234');
    anonymize.mockRejectedValue(
      new ProviderTimeoutError({ provider: 'anonymize' }),
    );
    const piiTool = {
      ...fakeTool('lookup'),
      returnsPii: true,
    } as unknown as BackendTool;
    const ctx = {
      context: RunContext.create({ orgId, threadId, isAnonymous: true }),
      toolCallId: 'c1',
      emit: jest.fn(),
    } as unknown as ToolExecutionContext;

    const [tool] = adapter.toRuntimeTools([piiTool]);

    await expect(tool.execute!({}, ctx)).rejects.toMatchObject({
      code: 'ANONYMIZATION_UNAVAILABLE',
      details: {
        hostError: {
          type: 'provider_timeout',
          context: { provider: 'anonymize' },
        },
      },
    });
  });

  it('serializes a thread-mask failure without raw persistence details', async () => {
    execute.mockResolvedValue('call Jane at 555-1234');
    anonymize.mockRejectedValue(
      new ThreadPiiMaskAnonymizationError(
        'new_masks_persistence',
        {
          textLength: 24,
          existingMaskCount: 2,
          newMaskCount: 1,
        },
        Object.assign(new Error('duplicate sensitive value'), {
          code: '23505',
          constraint: 'UQ_thread_pii_masks_thread_category_value',
          detail: 'sensitive value',
        }),
      ),
    );
    const piiTool = {
      ...fakeTool('lookup'),
      returnsPii: true,
    } as unknown as BackendTool;

    const [tool] = adapter.toRuntimeTools([piiTool]);

    await expect(tool.execute!({}, toolCtx(true))).rejects.toMatchObject({
      code: 'ANONYMIZATION_UNAVAILABLE',
      details: {
        hostError: {
          type: 'thread_pii_mask_failure',
          context: {
            code: 'THREAD_PII_MASK_PERSISTENCE_FAILED',
            stage: 'new_masks_persistence',
            textLength: 24,
            existingMaskCount: 2,
            newMaskCount: 1,
            databaseCode: '23505',
            databaseConstraint: 'UQ_thread_pii_masks_thread_category_value',
            causeType: 'Error',
          },
        },
      },
    });
  });

  it('surfaces an exposeToLLM tool error message to the model', async () => {
    execute.mockRejectedValue(
      new ToolExecutionFailedError({
        toolName: 'search',
        message: 'bad query',
        exposeToLLM: true,
      }),
    );

    const [tool] = adapter.toRuntimeTools([fakeTool('search')]);
    const result = await tool.execute!({}, toolCtx());

    expect(result).toEqual({
      result: expect.stringContaining('bad query'),
      isError: true,
    });
  });

  it('marks skill activation and artifact updates as exclusive', () => {
    const [activate, update, search] = adapter.toRuntimeTools([
      new ActivateSkillTool(),
      new UpdateDocumentTool(),
      new InternetSearchTool(),
    ]);

    expect(activate.exclusive).toBe(true);
    expect(update.exclusive).toBe(true);
    expect(search.exclusive).toBe(false);
  });

  it('reports a tool failure caused by cancellation as the cancellation', async () => {
    const controller = new AbortController();
    execute.mockImplementation(() => {
      controller.abort(new Error('Run consumer abandoned the stream'));
      return Promise.reject(
        new ToolExecutionFailedError({
          toolName: 'search',
          message: 'This operation was aborted',
          exposeToLLM: true,
        }),
      );
    });

    const [tool] = adapter.toRuntimeTools([fakeTool('search')]);
    const result = tool.execute!({}, toolCtx(true, controller.signal));

    await expect(result).rejects.toBe(controller.signal.reason);
    expect(anonymize).not.toHaveBeenCalled();
  });
});
