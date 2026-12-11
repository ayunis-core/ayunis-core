import { afterEach, expect, it, vi } from 'vitest';
import { uploadSourceFile } from './upload-source-file';

const transfer = vi.hoisted(() => vi.fn());
vi.mock('./transfer-source-file', () => ({ transferSourceFile: transfer }));
afterEach(() => vi.resetAllMocks());

it('abandons an allocated upload after a failed transfer without masking the original failure', async () => {
  const reserved = new Set<string>();
  const failure = new Error('transfer failed');
  transfer.mockRejectedValue(failure);
  const pending = uploadSourceFile(
    new File(['x'], 'sample.txt'),
    {
      createSession: async () => {
        reserved.add('upload');
        return { id: 'upload', multipart: false, partSizeBytes: 10 };
      },
      sign: async () => ({ url: 'https://storage.example/upload' }),
      complete: async () => 'completed',
      abort: async (id) => {
        reserved.delete(id);
        throw new Error('cleanup failed');
      },
    },
    new AbortController().signal,
  );
  await expect(pending).rejects.toBe(failure);
  expect(reserved.size).toBe(0);
});

it('returns the target result after transfer and completion without abandoning the upload', async () => {
  let state = 'reserved';
  transfer.mockResolvedValue(undefined);
  const result = await uploadSourceFile(
    new File(['x'], 'sample.txt'),
    {
      createSession: async () => ({
        id: 'upload',
        multipart: false,
        partSizeBytes: 10,
      }),
      sign: async () => ({ url: 'https://storage.example/upload' }),
      complete: async () => {
        state = 'completed';
        return { id: 'source' };
      },
      abort: async () => {
        state = 'aborted';
      },
    },
    new AbortController().signal,
  );
  expect(result).toEqual({ id: 'source' });
  expect(state).toBe('completed');
});
