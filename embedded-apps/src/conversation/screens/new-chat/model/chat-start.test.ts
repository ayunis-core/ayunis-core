import { describe, expect, it } from 'vitest';
import { prepareChat, type ChatStartRequest } from './chat-start';

describe('embedded preparation', () => {
  it('rejects unsupported resources before creating a thread', async () => {
    const request: ChatStartRequest = {
      text: 'Question',
      images: [],
      sources: [],
      isAnonymous: false,
      knowledgeBases: [{ id: 'kb', name: 'Budget' }],
      integrations: [],
    };
    await expect(
      prepareChat(request, new AbortController().signal),
    ).rejects.toThrow('chat.errorSendMessage');
  });
});
