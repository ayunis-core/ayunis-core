import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';
import { beforeAll, beforeEach, expect, it, vi } from 'vitest';
import {
  ChatRuntimeProvider,
  createChatRuntime,
  type HistoryOptions,
} from '#/engine.ts';
import { History, useHistoryState } from '#/ui.ts';
import { serveChatBackend, storedChat } from '#/test-host/serve-api.ts';
import { servedChatClient } from '#/test-host/serve-chat-api.tsx';

let backend: ReturnType<typeof serveChatBackend>;

beforeAll(async () => {
  await createInstance().use(initReactI18next).init({ lng: 'en' });
});

beforeEach(() => {
  backend = serveChatBackend([storedChat('first', 'First chat')]);
});

function HostState() {
  const { chats, empty } = useHistoryState();
  if (!chats) return null;
  return <p data-testid="host-state" data-empty={empty} />;
}

function renderHistory(options: HistoryOptions, children: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ChatRuntimeProvider runtime={createChatRuntime(servedChatClient())}>
        <History.Root {...options} onSelect={vi.fn()}>
          {children}
        </History.Root>
      </ChatRuntimeProvider>
    </QueryClientProvider>,
  );
}

function listRequests() {
  return backend.requests
    .filter(({ method, url }) => method === 'GET' && url === '/threads')
    .map(({ params }) => params);
}

it('asks for the chats of the host’s filters, a page at a time', async () => {
  renderHistory(
    { filters: { routineId: 'routine-1' }, search: 'budget' },
    <History.List />,
  );

  await waitFor(() =>
    expect(listRequests()).toEqual([
      { routineId: 'routine-1', search: 'budget', limit: 20, offset: 0 },
    ]),
  );
});

it('tells the host a scope without chats is empty, so it shows its empty state', async () => {
  backend = serveChatBackend([]);
  renderHistory({ filters: { routineId: 'routine-1' } }, <HostState />);

  const state = await screen.findByTestId('host-state');
  expect(state.dataset.empty).toBe('true');
});

it('does not take a search without matches for a scope without chats', async () => {
  backend = serveChatBackend([]);
  renderHistory(
    { filters: { routineId: 'routine-1' }, search: 'budget' },
    <HostState />,
  );

  const state = await screen.findByTestId('host-state');
  expect(state.dataset.empty).toBe('false');
});

it('does not take filters the user chose without matches for a user without chats', async () => {
  backend = serveChatBackend([]);
  renderHistory({ filters: { type: 'chat' }, filtered: true }, <HostState />);

  const state = await screen.findByTestId('host-state');
  expect(state.dataset.empty).toBe('false');
});

it('offers no Delete on a row the host made undeletable', async () => {
  renderHistory(
    {},
    <History.List>
      <History.Item deletable={false} testId="row" />
    </History.List>,
  );

  const row = await screen.findByTestId('row');
  expect(within(row).getByRole('link', { name: 'First chat' })).toBeTruthy();
  expect(within(row).queryByRole('button')).toBeNull();
});
