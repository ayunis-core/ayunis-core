import { randomUUID } from 'crypto';
import { CompactionCutNotInThreadError } from 'src/domain/threads/application/threads.errors';
import type { AppendThreadCompactionUseCase } from 'src/domain/threads/application/use-cases/append-thread-compaction/append-thread-compaction.use-case';
import type { UpdateThreadContextTokensUseCase } from 'src/domain/threads/application/use-cases/update-thread-context-tokens/update-thread-context-tokens.use-case';
import { ThreadCompactionRecorder } from './thread-compaction-recorder.service';

describe('ThreadCompactionRecorder', () => {
  const threadId = randomUUID();
  const compaction = {
    summary: 'Die Bürgerin fragt nach den Öffnungszeiten des Bürgerbüros.',
    lastCompactedMessageId: randomUUID(),
  };

  function recorder(append: jest.Mock) {
    const updateContextTokens = jest.fn().mockResolvedValue(undefined);
    return {
      updateContextTokens,
      recorder: new ThreadCompactionRecorder(
        { execute: append } as unknown as AppendThreadCompactionUseCase,
        {
          execute: updateContextTokens,
        } as unknown as UpdateThreadContextTokensUseCase,
      ),
    };
  }

  it('clears the pre-compaction context size, so the next run does not compact again on it', async () => {
    const { recorder: subject, updateContextTokens } = recorder(
      jest.fn().mockResolvedValue(undefined),
    );

    await subject.record(threadId, compaction);

    expect(updateContextTokens).toHaveBeenCalledWith(
      expect.objectContaining({ threadId, contextTokens: 0 }),
    );
  });

  it('keeps the context size when the compaction is not stored', async () => {
    const { recorder: subject, updateContextTokens } = recorder(
      jest
        .fn()
        .mockRejectedValue(
          new CompactionCutNotInThreadError(
            threadId,
            compaction.lastCompactedMessageId,
          ),
        ),
    );

    await expect(subject.record(threadId, compaction)).rejects.toBeInstanceOf(
      CompactionCutNotInThreadError,
    );
    expect(updateContextTokens).not.toHaveBeenCalled();
  });
});
