import type { ReactElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { PiiMaskProvider } from '#/shared/ui/markdown/index.ts';
import { ChatClientProvider } from '#/shared/api/chat-client-context.tsx';
import { serveChatApi, servedChatClient } from '#/test-host/serve-chat-api.tsx';
import { SourceCitationDialog } from './source-citation-dialog';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, values?: Readonly<Record<string, string | number>>) => {
      if (key === 'chat.sourceCitation.lines') {
        return `Lines ${values?.start}–${values?.end}`;
      }
      if (key === 'chat.sourceCitation.line') {
        return `Line ${values?.line}`;
      }
      return key;
    },
  }),
}));

beforeAll(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterAll(() => vi.unstubAllGlobals());

const threadId = '00000000-0000-0000-0000-000000000001';
const selectedCitation = {
  chunkId: '123e4567-e89b-12d3-a456-426614174000',
  label: 'Source 1',
};

/** The citation as served and already loaded, or its request still loading or failed. */
type CitationState = 'loading' | 'error' | Record<string, unknown>;

function renderDialog(
  state: CitationState,
  wrap: (dialog: ReactElement) => ReactElement = (dialog) => dialog,
) {
  const route = `GET /threads/${threadId}/source-chunks/${selectedCitation.chunkId}`;
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const client = servedChatClient();
  if (state === 'loading') {
    serveChatApi({ [route]: () => new Promise(() => undefined) });
  } else if (state === 'error') {
    serveChatApi();
  } else {
    serveChatApi({ [route]: state });
    queryClient.setQueryData(
      client.keys.sourceCitation(threadId, selectedCitation.chunkId),
      state,
    );
  }
  return render(
    <QueryClientProvider client={queryClient}>
      <ChatClientProvider client={client}>
        {wrap(
          <SourceCitationDialog
            threadId={threadId}
            selectedCitation={selectedCitation}
            events={{ onNewChat: vi.fn() }}
            onClose={vi.fn()}
          />,
        )}
      </ChatClientProvider>
    </QueryClientProvider>,
  );
}

describe('SourceCitationDialog', () => {
  it('opens immediately with a loading state', () => {
    renderDialog('loading');

    const dialog = screen.getByTestId('source-citation-dialog');
    expect(dialog.className).toContain('max-h-[90vh]');
    expect(dialog.className).toContain('sm:max-w-3xl');
    expect(screen.getByText('chat.sourceCitation.loading')).toBeTruthy();
  });

  it('shows source metadata and only the cited excerpt without remote images', () => {
    renderDialog({
      chunk: {
        id: selectedCitation.chunkId,
        content: 'Excerpt ![tracker](https://tracker.example/excerpt.png)',
        startLine: 3,
        endLine: 5,
      },
      source: {
        id: 'source-1',
        name: 'Policy.pdf',
        url: 'https://example.org/policy',
      },
      recording: null,
    });

    expect(screen.getByRole('heading', { name: 'Policy.pdf' })).toBeTruthy();
    expect(screen.getByText('Lines 3–5')).toBeTruthy();
    expect(screen.getByTestId('source-citation-excerpt').className).toContain(
      'bg-brand/10',
    );
    expect(
      screen.getByTestId('source-citation-scroll-area').className,
    ).toContain('min-w-0');
    expect(screen.queryByTestId('source-citation-full-text')).toBeNull();
    expect(screen.queryByText(/Full text/)).toBeNull();
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByRole('link').getAttribute('href')).toBe(
      'https://example.org/policy',
    );
  });

  it('shows a generic unavailable state for read errors', async () => {
    renderDialog('error');

    expect(await screen.findByTestId('source-citation-error')).toBeTruthy();
    expect(screen.getByText('chat.sourceCitation.unavailable')).toBeTruthy();
  });

  it('uses the surrounding chat PII context for cited excerpts', () => {
    const onUnmaskRequest = vi.fn();
    const mask = {
      id: 'mask-1',
      token: '{{pii:PERSON_1}}',
      value: 'Ada Lovelace',
      category: 'PERSON',
      unmasked: false,
    };
    renderDialog(
      {
        chunk: {
          id: selectedCitation.chunkId,
          content: `Contact ${mask.token}`,
          startLine: null,
          endLine: null,
        },
        source: { id: 'source-1', name: 'Source', url: null },
        recording: null,
      },
      (dialog) => (
        <PiiMaskProvider masks={[mask]} onUnmaskRequest={onUnmaskRequest}>
          {dialog}
        </PiiMaskProvider>
      ),
    );
    fireEvent.click(screen.getByTestId('pii-mask'));

    expect(onUnmaskRequest).toHaveBeenCalledWith(mask);
  });

  it.each([
    'javascript:alert(1)',
    'data:text/html,unsafe',
    '/relative/source',
    'not a URL',
  ])('does not link an unsafe source URL: %s', (url) => {
    renderDialog({
      chunk: {
        id: selectedCitation.chunkId,
        content: 'Excerpt',
        startLine: null,
        endLine: null,
      },
      source: { id: 'source-1', name: 'Source', url },
      recording: null,
    });

    expect(screen.queryByRole('link')).toBeNull();
  });
});
