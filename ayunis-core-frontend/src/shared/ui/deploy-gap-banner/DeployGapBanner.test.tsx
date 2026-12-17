import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { createApiTransport, getApiTransport } from '@/shared/api/transport';
import { configureAppApi } from '@/shared/api/client';
import { DeployGapBanner } from './DeployGapBanner';

const translations: Record<string, string> = {
  'common.deployGapBanner.title': 'Reconnecting…',
  'common.deployGapBanner.description':
    'Ayunis is temporarily unavailable. This page continues automatically.',
};

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => translations[key] ?? key,
  }),
}));

function respondWith(statuses: number[]) {
  let calls = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn(() => {
      const status = statuses[Math.min(calls++, statuses.length - 1)];
      return Promise.resolve(
        new Response('"ok"', {
          status,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    }),
  );
}

function getThreads() {
  return getApiTransport().request('/threads');
}

describe(DeployGapBanner.name, () => {
  beforeEach(() => {
    vi.useFakeTimers();
    configureAppApi(
      createApiTransport({ baseUrl: '/api', credentials: 'include' }),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('appears once a mounted page starts retrying through a deploy restart and clears when it recovers', async () => {
    respondWith([502, 200]);
    render(<DeployGapBanner />);
    expect(screen.queryByRole('status')).toBeNull();

    const request = getThreads();
    await act(() => vi.advanceTimersByTimeAsync(0));

    const status = screen.getByRole('status');
    expect(status.textContent).toContain('Reconnecting…');
    expect(status.textContent).toContain('continues automatically');

    await act(() => vi.runAllTimersAsync());
    await request;
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('stays hidden for failures that are not a deploy restart', async () => {
    respondWith([500]);
    render(<DeployGapBanner />);

    const request = getThreads().catch(() => undefined);
    await act(() => vi.advanceTimersByTimeAsync(0));

    expect(screen.queryByRole('status')).toBeNull();
    await request;
  });
});
