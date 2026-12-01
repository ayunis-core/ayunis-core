import {
  MockProvider,
  run,
  textTurn,
  type ProviderChunk,
  type RunEvent,
} from '@ayunis/agent-runtime';
import { randomUUID } from 'crypto';
import type { UpdateThreadContextTokensUseCase } from 'src/domain/threads/application/use-cases/update-thread-context-tokens/update-thread-context-tokens.use-case';
import { ContextSizeHookFactory } from './context-size-hook.factory';

async function drain(events: AsyncIterable<RunEvent>): Promise<RunEvent[]> {
  const collected: RunEvent[] = [];
  for await (const event of events) collected.push(event);
  return collected;
}

const messages = [
  {
    role: 'user' as const,
    content: [
      { type: 'text' as const, text: 'Wann ist das Bürgerbüro offen?' },
    ],
  },
];

function recordedContextTokens(execute: jest.Mock): number[] {
  return execute.mock.calls.map(
    ([command]: [{ contextTokens: number }]) => command.contextTokens,
  );
}

describe('ContextSizeHookFactory', () => {
  it('stores each call’s own input, cache and output tokens instead of adding them up across calls', async () => {
    const execute = jest.fn().mockResolvedValue(undefined);
    const factory = new ContextSizeHookFactory({
      execute,
    } as unknown as UpdateThreadContextTokensUseCase);
    const emptyAnswer: ProviderChunk[] = [
      {
        usage: { inputTokens: 900, cacheReadInputTokens: 100 },
        finishReason: 'stop',
      },
    ];
    const provider = new MockProvider([
      emptyAnswer,
      textTurn('Montag bis Freitag von 8 bis 12 Uhr.', {
        inputTokens: 1_200,
        cacheReadInputTokens: 300,
        cacheWriteInputTokens: 50,
        outputTokens: 80,
      }),
    ]);
    const threadId = randomUUID();

    await drain(
      run({
        instructions: 'Answer municipal service questions.',
        model: provider,
        messages,
        hooks: [factory.create({ threadId })],
        retry: { maxRetries: 1 },
      }),
    );

    expect(recordedContextTokens(execute)).toEqual([1_000, 1_630]);
    expect(execute).toHaveBeenCalledWith(expect.objectContaining({ threadId }));
  });

  it('keeps the last measurement when a call reports no usage', async () => {
    const execute = jest.fn().mockResolvedValue(undefined);
    const factory = new ContextSizeHookFactory({
      execute,
    } as unknown as UpdateThreadContextTokensUseCase);
    const provider = new MockProvider([
      [{ textDelta: 'Samstags ist geschlossen.' }, { finishReason: 'stop' }],
    ]);

    await drain(
      run({
        instructions: 'Answer municipal service questions.',
        model: provider,
        messages,
        hooks: [factory.create({ threadId: randomUUID() })],
      }),
    );

    expect(execute).not.toHaveBeenCalled();
  });

  it('does not fail the run when the size cannot be stored', async () => {
    const factory = new ContextSizeHookFactory({
      execute: jest.fn().mockRejectedValue(new Error('connection lost')),
    } as unknown as UpdateThreadContextTokensUseCase);

    const events = await drain(
      run({
        instructions: 'Answer municipal service questions.',
        model: new MockProvider([textTurn('Samstags ist geschlossen.')]),
        messages,
        hooks: [factory.create({ threadId: randomUUID() })],
      }),
    );

    expect(events.at(-1)).toMatchObject({
      type: 'run_end',
      status: 'completed',
    });
  });
});
