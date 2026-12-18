import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkWordHostSupport } from '@/features/word-document/host/word-host-support';

function stubOffice(host: string, version: string, hasDialog = true) {
  vi.stubGlobal('window', { setTimeout, clearTimeout });
  vi.stubGlobal('Office', {
    HostType: { Word: 'Word' },
    onReady: () => Promise.resolve(),
    context: {
      host,
      requirements: {
        isSetSupported: (set: string, minimum: string) =>
          set === 'WordApi' && minimum === version,
      },
      ui: hasDialog ? { displayDialogAsync: vi.fn() } : {},
    },
  });
}

describe('Word host support', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('accepts a Word client with the startup requirement set and sign-in dialog', async () => {
    stubOffice('Word', '1.1');
    await expect(checkWordHostSupport()).resolves.toBe('supported');
  });

  it('refuses another Office host even if it reports support for WordApi', async () => {
    stubOffice('Excel', '1.1');
    await expect(checkWordHostSupport()).resolves.toBe('wrongHost');
  });

  it('refuses a Word client without the startup requirement set', async () => {
    stubOffice('Word', '1.0');
    await expect(checkWordHostSupport()).resolves.toBe('unsupportedApi');
  });

  it('refuses a Word client that cannot open the sign-in dialog', async () => {
    stubOffice('Word', '1.1', false);
    await expect(checkWordHostSupport()).resolves.toBe('unsupportedDialog');
  });

  it('reports an unavailable Office runtime', async () => {
    await expect(checkWordHostSupport()).resolves.toBe('officeUnavailable');
  });
});
