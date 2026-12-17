import { afterEach, expect, expectTypeOf, it, vi } from 'vitest';
import {
  createSourceUpload,
  type SourceUploadOptions,
  type StorageRequest,
} from './index';

const transfer = vi.hoisted(() => vi.fn());
vi.mock('./source-file-transfer', () => ({
  SourceFileTransfer: class {
    run = transfer;
  },
}));
afterEach(() => vi.resetAllMocks());

const file = new File(['x'], 'sample.txt');
const session = { id: 'upload', multipart: false, partSizeBytes: 10 };

function uploadOperations() {
  return {
    createUploadSession: vi.fn(async () => session),
    signStorageRequest: vi.fn(async () => ({
      url: 'https://storage.example/upload',
    })),
    completeUpload: vi.fn(async () => ({ id: 'source' })),
    abortUploadSession: vi.fn(async () => {}),
  };
}

it('reserves only after start and completes once when started twice', async () => {
  const operations = uploadOperations();
  const upload = createSourceUpload({ file, operations });

  expect(operations.createUploadSession).not.toHaveBeenCalled();
  const result = upload.start();
  expect(upload.start()).toBe(result);

  await expect(result).resolves.toEqual({ id: 'source' });
  expect(operations.createUploadSession).toHaveBeenCalledOnce();
  expect(operations.completeUpload).toHaveBeenCalledOnce();
  expect(operations.abortUploadSession).not.toHaveBeenCalled();
});

it.each([undefined, null, '', '   ', 123])(
  'rejects upload session ID %s before starting a transfer',
  async (id) => {
    const operations = uploadOperations();
    operations.createUploadSession.mockResolvedValue({
      ...session,
      id,
    } as typeof session);
    const upload = createSourceUpload({ file, operations });

    await expect(upload.start()).rejects.toThrow(
      'Upload session must return a non-empty ID',
    );
    expect(transfer).not.toHaveBeenCalled();
    expect(operations.completeUpload).not.toHaveBeenCalled();
    expect(operations.abortUploadSession).not.toHaveBeenCalled();
  },
);

it('makes no reservation when canceled before start', async () => {
  const operations = uploadOperations();
  const upload = createSourceUpload({ file, operations });

  upload.cancel();

  await expect(upload.start()).rejects.toMatchObject({ name: 'AbortError' });
  expect(operations.createUploadSession).not.toHaveBeenCalled();
});

it.each(['handle', 'parent signal'])(
  'cleans up a reservation that arrives after cancellation through the %s',
  async (cancelVia) => {
    const parent = new AbortController();
    const operations = uploadOperations();
    let reserve!: (value: typeof session) => void;
    operations.createUploadSession.mockImplementation(
      () =>
        new Promise((resolve) => {
          reserve = resolve;
        }),
    );
    const upload = createSourceUpload({
      file,
      operations,
      parentSignal: parent.signal,
    });

    const result = upload.start();
    await Promise.resolve();
    if (cancelVia === 'handle') upload.cancel();
    else parent.abort();
    reserve(session);

    await expect(result).rejects.toMatchObject({ name: 'AbortError' });
    expect(transfer).not.toHaveBeenCalled();
    expect(operations.completeUpload).not.toHaveBeenCalled();
    expect(operations.abortUploadSession).toHaveBeenCalledWith(session.id);
  },
);

it.each(['transfer', 'completion'])(
  'cleans up a failed %s without masking the original failure',
  async (stage) => {
    const operations = uploadOperations();
    const failure = new Error('upload failed');
    if (stage === 'transfer') transfer.mockRejectedValue(failure);
    else operations.completeUpload.mockRejectedValue(failure);
    operations.abortUploadSession.mockRejectedValue(
      new Error('cleanup failed'),
    );

    const upload = createSourceUpload({ file, operations });

    await expect(upload.start()).rejects.toBe(failure);
    expect(operations.abortUploadSession).toHaveBeenCalledWith(session.id);
  },
);

it('requires a file and every API operation in the public type', () => {
  type Options = SourceUploadOptions<unknown>;
  type Operations = Options['operations'];

  expectTypeOf<Options>().toExtend<{ file: File; operations: Operations }>();
  expectTypeOf<Operations>().toEqualTypeOf<Required<Operations>>();
});

it('requires the multipart ID and part number together for a part request', () => {
  expectTypeOf<{
    method: 'PUT';
    partNumber: number;
  }>().not.toExtend<StorageRequest>();
  expectTypeOf<{
    method: 'PUT';
    multipartUploadId: string;
  }>().not.toExtend<StorageRequest>();
  expectTypeOf<{ method: 'GET' }>().not.toExtend<StorageRequest>();
  expectTypeOf<{
    method: 'POST';
    multipartUploadId: string;
    partNumber: number;
  }>().not.toExtend<StorageRequest>();
});
