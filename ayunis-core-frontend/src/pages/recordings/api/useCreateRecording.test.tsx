import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCreateRecording } from './useCreateRecording';

const { request, uploadSourceFile, client } = vi.hoisted(() => ({
  request: vi.fn(),
  uploadSourceFile: vi.fn(),
  client: { track: vi.fn() },
}));
vi.mock('@ayunis/api-client/request', () => ({ customAxiosInstance: request }));
vi.mock('@ayunis/api-client/source-upload', () => ({ uploadSourceFile }));
vi.mock('@/shared/lib/openpanel', () => ({ openPanel: client }));
vi.mock('@/shared/lib/toast', () => ({
  showError: vi.fn(),
  showSuccess: vi.fn(),
}));
vi.mock('@tanstack/react-router', () => ({
  useRouter: () => ({ navigate: vi.fn() }),
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

function wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

const file = new File(['audio'], 'meeting.mp3', { type: 'audio/mpeg' });

beforeEach(() => {
  vi.clearAllMocks();
  request.mockResolvedValue({ id: 'recording-1' });
  client.track.mockResolvedValue(undefined);
});
afterEach(cleanup);

describe('recording_created', () => {
  it('reports a named recording whose audio was uploaded', async () => {
    uploadSourceFile.mockResolvedValue({ id: 'recording-1' });
    const { result } = renderHook(() => useCreateRecording(), { wrapper });

    await act(() =>
      result.current.createRecording({ name: 'Council meeting', file }),
    );

    expect(client.track.mock.calls).toEqual([
      [
        'recording_created',
        { has_audio: true, named: true, workspace_context: false },
      ],
    ]);
  });

  it('reports a recording left to its AI name without audio when the upload failed', async () => {
    uploadSourceFile.mockRejectedValue(new Error('upload interrupted'));
    const { result } = renderHook(() => useCreateRecording(), { wrapper });

    await act(() => result.current.createRecording({ file }));

    expect(client.track.mock.calls).toEqual([
      [
        'recording_created',
        { has_audio: false, named: false, workspace_context: false },
      ],
    ]);
  });

  it('sends nothing when the recording could not be created', async () => {
    request.mockRejectedValue(new Error('create failed'));
    const { result } = renderHook(() => useCreateRecording(), { wrapper });

    await act(() =>
      result.current.createRecording({ file }).catch(() => undefined),
    );

    expect(client.track).not.toHaveBeenCalled();
  });
});
