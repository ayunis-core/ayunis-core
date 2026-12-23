import { describe, expect, it } from 'vitest';
import { answerChatApi } from '#/test-host/serve-chat-api.tsx';
import { userCapabilities } from './user-capabilities';

function serve(scopes: readonly string[], failing?: string) {
  const api: Record<string, unknown> = {
    '/auth/me': { scopes },
    '/feature-toggles': { voiceEnabled: true, readAloudEnabled: true },
    '/models/permitted/language-models': [{ id: 'model-1' }],
    '/models/embedding/enabled': { isEmbeddingModelEnabled: true },
  };
  answerChatApi(({ url }) => {
    if (url === failing) throw new Error('Unavailable');
    return api[url];
  });
}

describe('the signed-in session’s capabilities', () => {
  it('give a browser session, which has no surface scopes, what the instance enables', async () => {
    serve([]);

    await expect(userCapabilities()).resolves.toEqual({
      documentUploads: true,
      voice: true,
      readAloud: true,
      modelChoice: false,
    });
  });

  it('withhold uploads and voice from a token without their scopes', async () => {
    serve(['chat', 'models:read']);

    await expect(userCapabilities()).resolves.toMatchObject({
      documentUploads: false,
      voice: false,
      readAloud: false,
    });
  });

  it('withhold only what a source that failed decides', async () => {
    serve([], '/feature-toggles');

    await expect(userCapabilities()).resolves.toEqual({
      documentUploads: true,
      voice: false,
      readAloud: false,
      modelChoice: false,
    });
  });

  it('are unknown, not granted, when the session’s scopes cannot be read', async () => {
    answerChatApi(({ url }) => {
      if (url === '/auth/me') throw new Error('Offline');
      return {};
    });

    await expect(userCapabilities()).rejects.toThrow('Offline');
  });
});
