import type { UUID } from 'crypto';
import { InvalidateHistoryFromMessageUseCase } from './invalidate-history-from-message.use-case';
import { InvalidateHistoryFromMessageCommand } from './invalidate-history-from-message.command';

const threadId = '123e4567-e89b-12d3-a456-426614174000' as UUID;
const messageId = '0b9d6c1e-6f2a-4c1e-9a7d-2f3e4a5b6c71' as UUID;

it('clears the measured context size, which still describes the history before the edit', async () => {
  const updateContextTokens = jest.fn().mockResolvedValue(undefined);
  const useCase = new InvalidateHistoryFromMessageUseCase(
    { deleteCoveringMessage: jest.fn().mockResolvedValue(undefined) } as never,
    { updateContextTokens } as never,
  );

  await useCase.execute(
    new InvalidateHistoryFromMessageCommand(threadId, messageId),
  );

  expect(updateContextTokens.mock.calls[0][0]).toEqual({
    threadId,
    contextTokens: 0,
  });
});
