import type {
  AfterToolCallContext,
  Hook,
  Message,
} from '@ayunis/agent-runtime';
import { randomUUID } from 'crypto';
import { SourceCreator } from 'src/domain/sources/domain/source-creator.enum';
import { SourceStatus } from 'src/domain/sources/domain/source-status.enum';
import { FileType, TextType } from 'src/domain/sources/domain/source-type.enum';
import type { Source } from 'src/domain/sources/domain/source.entity';
import { FileSource } from 'src/domain/sources/domain/sources/text-source.entity';
import type { RunProfileHandle } from 'src/domain/runs/application/models/run-capabilities/run-capability.model';
import {
  SOURCE_IMPORT_ENDED_EVENT,
  SOURCE_IMPORT_STARTED_EVENT,
} from 'src/domain/runs/application/util/agent-runtime/source-import-events.util';
import { turnContext } from 'src/domain/runs/testing/runtime-hook-context.fixture';
import {
  SOURCE_IMPORT_POLL_INTERVAL_MS,
  SOURCE_IMPORT_WAIT_LIMIT_MS,
  SourceImportHookFactory,
} from './source-import-hook.factory';

const threadId = randomUUID();
const MCP_TOOL = 'mcp__tool__fetch_document__3f2a9c1d';

function aFile(name: string, status = SourceStatus.PROCESSING): FileSource {
  return new FileSource({
    id: randomUUID(),
    fileType: FileType.PDF,
    name,
    type: TextType.FILE,
    status,
    createdBy: SourceCreator.SYSTEM,
  });
}

function withStatus(source: FileSource, status: SourceStatus): FileSource {
  return new FileSource({ ...source, type: TextType.FILE, status });
}

/**
 * The thread's sources as the hook reads them, and the statuses its polls
 * see, one entry per poll (the last one repeats).
 */
function setup(options: {
  known?: Source[];
  threadSources: Source[];
  polls?: Source[][];
}) {
  const polls = [...(options.polls ?? [[]])];
  const getThreadSources = {
    execute: jest.fn().mockResolvedValue(options.threadSources),
  };
  const getSourcesByIds = {
    execute: jest.fn(() =>
      Promise.resolve(polls.length > 1 ? polls.shift() : polls[0]),
    ),
  };
  const factory = new SourceImportHookFactory(
    getThreadSources as never,
    getSourcesByIds as never,
  );
  const controller = new AbortController();
  const refresh = jest.fn().mockResolvedValue(undefined);
  const run: RunProfileHandle = {
    refresh,
    capabilityCatalog: () => [],
    signal: controller.signal,
  };
  const hook = factory.create({
    threadId,
    knownSources: options.known ?? [],
  })(run);
  return { hook, refresh, controller, getThreadSources, getSourcesByIds };
}

function afterToolCall(
  hook: Hook,
  overrides: Partial<AfterToolCallContext> = {},
): Promise<void> {
  const ctx = {
    ...turnContext(),
    toolCall: { id: 'call-1', name: MCP_TOOL, input: {} },
    result: 'File "Bauantrag.pdf" imported as source …',
    isError: false,
    outcome: 'success',
    isLastToolCall: true,
    endsRun: false,
    ...overrides,
  } as AfterToolCallContext;
  return Promise.resolve(hook.afterToolCall?.(ctx));
}

async function beforeModelTurn(
  hook: Hook,
  overrides: Parameters<typeof turnContext>[0] = {},
) {
  const ctx = turnContext({ turn: 2, ...overrides });
  const done = Promise.resolve(hook.beforeModelTurn?.(ctx));
  await jest.advanceTimersByTimeAsync(SOURCE_IMPORT_WAIT_LIMIT_MS + 60_000);
  await done;
  const emitted = (ctx.emit as jest.Mock).mock.calls.map(
    ([event]: [{ name: string; data: unknown }]) => event,
  );
  return { ctx, emitted };
}

describe('SourceImportHookFactory', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('waits for the file an MCP call imported until it is processed, then refreshes the run', async () => {
    const imported = aFile('Bauantrag.pdf');
    const { hook, refresh, getSourcesByIds } = setup({
      threadSources: [imported],
      polls: [
        [imported],
        [imported],
        [withStatus(imported, SourceStatus.READY)],
      ],
    });

    await afterToolCall(hook);
    const { ctx, emitted } = await beforeModelTurn(hook);

    expect(emitted).toEqual([
      {
        name: SOURCE_IMPORT_STARTED_EVENT,
        data: [{ id: imported.id, name: 'Bauantrag.pdf', fileType: 'pdf' }],
      },
      { name: SOURCE_IMPORT_ENDED_EVENT, data: {} },
    ]);
    expect(getSourcesByIds.execute).toHaveBeenCalledTimes(3);
    expect(refresh).toHaveBeenCalledWith(ctx);
  });

  it('refreshes only after the wait has ended, so the model sees the processed file', async () => {
    const imported = aFile('Bauantrag.pdf');
    const { hook, refresh } = setup({
      threadSources: [imported],
      polls: [[imported], [withStatus(imported, SourceStatus.FAILED)]],
    });
    await afterToolCall(hook);
    const ctx = turnContext({ turn: 2 });

    const done = Promise.resolve(hook.beforeModelTurn?.(ctx));
    await jest.advanceTimersByTimeAsync(SOURCE_IMPORT_POLL_INTERVAL_MS - 1);
    expect(refresh).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1);
    await done;

    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('does not wait for a file that was already processing before the MCP call', async () => {
    const uploaded = aFile('Haushaltsplan.pdf');
    const { hook, refresh } = setup({
      known: [uploaded],
      threadSources: [uploaded],
      polls: [[uploaded]],
    });

    await afterToolCall(hook);
    const { emitted } = await beforeModelTurn(hook);

    expect(emitted).toEqual([]);
    expect(refresh).not.toHaveBeenCalled();
  });

  it('waits only for the new file when an earlier upload is still processing', async () => {
    const uploaded = aFile('Haushaltsplan.pdf');
    const imported = aFile('Bauantrag.pdf');
    const { hook, getSourcesByIds } = setup({
      known: [uploaded],
      threadSources: [uploaded, imported],
      polls: [[withStatus(imported, SourceStatus.READY)]],
    });

    await afterToolCall(hook);
    await beforeModelTurn(hook);

    expect(getSourcesByIds.execute).toHaveBeenCalledWith(
      expect.objectContaining({ sourceIds: [imported.id] }),
    );
  });

  it('does not wait after a tool call that is not an MCP call', async () => {
    const { hook, refresh, getThreadSources } = setup({
      threadSources: [aFile('Entwurf.pdf')],
    });

    await afterToolCall(hook, {
      toolCall: { id: 'call-1', name: 'create_file', input: {} },
    });
    const { emitted } = await beforeModelTurn(hook);

    expect(emitted).toEqual([]);
    expect(refresh).not.toHaveBeenCalled();
    expect(getThreadSources.execute).not.toHaveBeenCalled();
  });

  it('does not wait after a failed MCP call', async () => {
    const { hook, refresh } = setup({
      threadSources: [aFile('Bauantrag.pdf')],
    });

    await afterToolCall(hook, { isError: true, outcome: 'error' });
    const { emitted } = await beforeModelTurn(hook);

    expect(emitted).toEqual([]);
    expect(refresh).not.toHaveBeenCalled();
  });

  it('refreshes without waiting when the file the MCP call imported is already processed', async () => {
    const { hook, refresh } = setup({
      threadSources: [aFile('Haushalt.csv', SourceStatus.READY)],
    });

    await afterToolCall(hook);
    const { ctx, emitted } = await beforeModelTurn(hook);

    expect(emitted).toEqual([]);
    expect(refresh).toHaveBeenCalledWith(ctx);
  });

  it('continues after 15 minutes with the file still processing', async () => {
    const imported = aFile('Gutachten.pdf');
    const { hook, refresh } = setup({
      threadSources: [imported],
      polls: [[imported]],
    });
    await afterToolCall(hook);
    const ctx = turnContext({ turn: 2 });

    const done = Promise.resolve(hook.beforeModelTurn?.(ctx));
    await jest.advanceTimersByTimeAsync(SOURCE_IMPORT_WAIT_LIMIT_MS - 1);
    expect(refresh).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1);
    await done;

    expect(ctx.emit).toHaveBeenLastCalledWith({
      name: SOURCE_IMPORT_ENDED_EVENT,
      data: {},
    });
    expect(refresh).toHaveBeenCalledWith(ctx);
  });

  it('ends the wait without refreshing when the run is stopped', async () => {
    const imported = aFile('Gutachten.pdf');
    const { hook, refresh, controller } = setup({
      threadSources: [imported],
      polls: [[imported]],
    });
    await afterToolCall(hook);
    const ctx = turnContext({ turn: 2 });

    const done = Promise.resolve(hook.beforeModelTurn?.(ctx));
    await jest.advanceTimersByTimeAsync(SOURCE_IMPORT_POLL_INTERVAL_MS / 2);
    controller.abort();
    await done;

    expect(ctx.emit).toHaveBeenLastCalledWith({
      name: SOURCE_IMPORT_ENDED_EVENT,
      data: {},
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it('does not refresh when the run is stopped while the status is checked', async () => {
    const imported = aFile('Gutachten.pdf');
    const { hook, refresh, controller, getSourcesByIds } = setup({
      threadSources: [imported],
    });
    getSourcesByIds.execute.mockImplementation(() => {
      controller.abort();
      return Promise.resolve([withStatus(imported, SourceStatus.READY)]);
    });

    await afterToolCall(hook);
    await beforeModelTurn(hook);

    expect(refresh).not.toHaveBeenCalled();
  });

  it('ends the wait at once when the run was stopped during a status check', async () => {
    const imported = aFile('Gutachten.pdf');
    const { hook, controller, getSourcesByIds } = setup({
      threadSources: [imported],
    });
    getSourcesByIds.execute.mockImplementation(() => {
      controller.abort();
      return Promise.resolve([imported]);
    });
    await afterToolCall(hook);
    const ctx = turnContext({ turn: 2 });

    await hook.beforeModelTurn?.(ctx);

    expect(ctx.emit).toHaveBeenLastCalledWith({
      name: SOURCE_IMPORT_ENDED_EVENT,
      data: {},
    });
  });

  it('waits for an import only once', async () => {
    const imported = aFile('Bauantrag.pdf');
    const { hook, refresh } = setup({
      threadSources: [imported],
      polls: [[withStatus(imported, SourceStatus.READY)]],
    });

    await afterToolCall(hook);
    await beforeModelTurn(hook);
    await afterToolCall(hook);
    const { emitted } = await beforeModelTurn(hook, { turn: 3 });

    expect(emitted).toEqual([]);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('waits for the files a confirmed MCP call imported before the first model call', async () => {
    const imported = aFile('Bauantrag.pdf');
    const { hook, refresh } = setup({
      threadSources: [imported],
      polls: [[withStatus(imported, SourceStatus.READY)]],
    });
    const messages: Message[] = [
      { role: 'user', content: [{ type: 'text', text: 'Hol den Bauantrag' }] },
      {
        role: 'tool_result',
        content: [
          {
            type: 'tool_result',
            toolCallId: 'call-1',
            toolName: MCP_TOOL,
            result: `File "Bauantrag.pdf" imported as source ${imported.id}.`,
          },
        ],
      },
    ];

    const { emitted } = await beforeModelTurn(hook, { turn: 1, messages });

    expect(emitted.map((event) => event.name)).toEqual([
      SOURCE_IMPORT_STARTED_EVENT,
      SOURCE_IMPORT_ENDED_EVENT,
    ]);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('does not look up sources before the first model call of a run that starts with a message', async () => {
    const { hook, getThreadSources } = setup({
      threadSources: [aFile('Bauantrag.pdf')],
    });

    await beforeModelTurn(hook, {
      turn: 1,
      messages: [{ role: 'user', content: [{ type: 'text', text: 'Hallo' }] }],
    });

    expect(getThreadSources.execute).not.toHaveBeenCalled();
  });
});
