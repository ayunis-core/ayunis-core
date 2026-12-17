import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  RecordingResponseDto,
  RecordingSpeakerDto,
  RecordingStatus,
} from '@/shared/api/schemas';
import { useRecording } from './useRecording';
import { useRecordingTranscript } from './useRecordingTranscript';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));

vi.mock('@/shared/api/request', async () => {
  const { requestDouble } = await import('@/shared/api/request-double');
  return { apiRequest: requestDouble(request) };
});

const RECORDING_ID = 'recording-id';

let client: QueryClient;
let status: RecordingStatus;
let speakers: RecordingSpeakerDto[];

function recording(): RecordingResponseDto {
  return { id: RECORDING_ID, status } as RecordingResponseDto;
}

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function renderRecordingWithTranscript() {
  const loaded = recording();
  return renderHook(
    () => ({
      recording: useRecording(loaded),
      transcript: useRecordingTranscript(RECORDING_ID, true),
    }),
    { wrapper },
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 5 * 60 * 1000 } },
  });
  status = 'summarizing';
  speakers = [{ number: 1, label: 'speaker_1', name: null, suggested: false }];
  request.mockImplementation(async ({ url }: { url: string }) => {
    if (url === `/recordings/${RECORDING_ID}`) return recording();
    if (url === `/recordings/${RECORDING_ID}/transcript`) {
      return { turns: [], speakers };
    }
    return undefined;
  });
});

afterEach(() => {
  cleanup();
  client.clear();
  vi.useRealTimers();
});

describe('useRecording', () => {
  it('shows the speaker names suggested by the summary in a transcript loaded while summarizing', async () => {
    const { result } = renderRecordingWithTranscript();
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(result.current.transcript.speakers[0]?.name).toBeNull();

    status = 'ready';
    speakers = [
      { number: 1, label: 'speaker_1', name: 'Anna Weber', suggested: true },
    ];
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    await act(() => vi.advanceTimersByTimeAsync(1));

    expect(result.current.recording.status).toBe('ready');
    expect(result.current.transcript.speakers[0]).toMatchObject({
      name: 'Anna Weber',
      suggested: true,
    });
  });
});
