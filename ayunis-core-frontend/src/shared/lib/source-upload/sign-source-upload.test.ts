import { expect, it, vi } from 'vitest';
import { signSourceUpload } from '@/shared/api/source-upload/sign-source-upload';

const sign = vi.hoisted(() => vi.fn());
vi.mock('@/shared/api/endpoints', () => ({
  sourceUploadsControllerSign: sign,
}));

it('sends a whole-object PUT without multipart fields', async () => {
  const { signal } = new AbortController();
  await signSourceUpload('session-1', { method: 'PUT' }, signal);

  expect(sign).toHaveBeenLastCalledWith(
    'session-1',
    { method: 'PUT', uploadId: undefined, partNumber: undefined },
    { signal },
  );
});

it('maps the storage multipart ID separately from the Core session ID', async () => {
  const { signal } = new AbortController();
  await signSourceUpload(
    'session-1',
    { method: 'PUT', multipartUploadId: 'mp-1', partNumber: 3 },
    signal,
  );

  expect(sign).toHaveBeenLastCalledWith(
    'session-1',
    { method: 'PUT', uploadId: 'mp-1', partNumber: 3 },
    { signal },
  );
});
