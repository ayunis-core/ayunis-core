import { SourceUploadTransferError } from '@ayunis/source-upload';
import { ApiError } from '@/shared/api/transport';
import type { TFunction } from 'i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createChatUpload } from '@/shared/api/source-upload';
import handleSourceUploadError from '@/shared/lib/handle-source-upload-error';

const mocks = vi.hoisted(() => ({
  sign: vi.fn(),
  showError: vi.fn(),
  reserve: vi.fn(),
  complete: vi.fn(),
  abort: vi.fn(),
}));
vi.mock('@/shared/api/endpoints', () => ({
  sourceUploadsControllerSign: mocks.sign,
  sourceUploadsControllerAbort: mocks.abort,
  threadSourcesControllerCreateUpload: mocks.reserve,
  threadSourcesControllerCompleteUpload: mocks.complete,
}));
vi.mock('@/shared/lib/toast', () => ({ showError: mocks.showError }));
const t = ((key: string) => key) as TFunction;

class StorageRequest {
  status = 200;
  statusText = 'OK';
  responseText = '';
  upload = {};
  onload?: () => void;
  private method = '';

  open(method: string) {
    this.method = method;
  }
  setRequestHeader() {
    return undefined;
  }
  getResponseHeader() {
    return '"part-etag"';
  }
  abort() {
    return undefined;
  }
  send() {
    this.responseText =
      this.method === 'POST'
        ? '<InitiateMultipartUploadResult><UploadId>multipart-1</UploadId></InitiateMultipartUploadResult>'
        : '';
    queueMicrotask(() => this.onload?.());
  }
}

describe('already-aborted transfers', () => {
  it('rejects with AbortError before any request when the signal is already aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    const upload = createChatUpload(
      'thread-1',
      new File(['x'], 'a.pdf', { type: 'application/pdf' }),
      { parentSignal: controller.signal },
    );

    await expect(upload.start()).rejects.toMatchObject({ name: 'AbortError' });
    expect(mocks.reserve).not.toHaveBeenCalled();
    expect(mocks.sign).not.toHaveBeenCalled();
  });
});

describe('real Uppy signing errors', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('reserves and completes against the chat that created the handle', async () => {
    vi.stubGlobal('XMLHttpRequest', StorageRequest);
    mocks.reserve.mockResolvedValue({
      id: 'upload-1',
      multipart: false,
      partSizeBytes: 8 * 1024 * 1024,
    });
    mocks.sign.mockResolvedValue({
      url: 'https://storage.example.test/upload',
    });
    const sources = [{ id: 'source-1' }];
    mocks.complete.mockResolvedValue(sources);
    const onTransferProgress = vi.fn();
    const file = new File(['Budget'], 'Budget.pdf', {
      type: 'application/pdf',
    });
    const upload = createChatUpload('thread-1', file, { onTransferProgress });

    expect(mocks.reserve).not.toHaveBeenCalled();
    const result = upload.start();
    await vi.runAllTimersAsync();

    await expect(result).resolves.toBe(sources);
    expect(mocks.reserve).toHaveBeenCalledWith(
      'thread-1',
      { fileName: file.name, mimeType: file.type, fileSize: file.size },
      { signal: expect.any(AbortSignal) },
    );
    expect(mocks.complete).toHaveBeenCalledWith('thread-1', 'upload-1', {
      signal: expect.any(AbortSignal),
    });
    expect(onTransferProgress).toHaveBeenLastCalledWith(1);
    expect(mocks.abort).not.toHaveBeenCalled();
  });

  it.each([
    undefined,
    '/relative-upload-url',
    'http:relative-upload',
    'file:///upload',
    'https://',
  ])('rejects signing URL %s before sending file bytes', async (url) => {
    const send = vi.fn();
    vi.stubGlobal(
      'XMLHttpRequest',
      class extends StorageRequest {
        override send() {
          send();
          super.send();
        }
      },
    );
    mocks.reserve.mockResolvedValue({
      id: 'upload-1',
      multipart: false,
      partSizeBytes: 8 * 1024 * 1024,
    });
    mocks.sign.mockResolvedValue({ url });
    const upload = createChatUpload(
      'thread-1',
      new File(['Budget'], 'Budget.pdf'),
    );

    const pending = upload.start();
    const result = expect(pending).rejects.toBeInstanceOf(
      SourceUploadTransferError,
    );
    await vi.runAllTimersAsync();
    await result;
    await expect(pending).rejects.toMatchObject({
      cause: expect.any(TypeError),
    });

    expect(send).not.toHaveBeenCalled();
    expect(mocks.complete).not.toHaveBeenCalled();
    expect(mocks.abort).toHaveBeenCalledWith('upload-1');
  });

  it('stops an active storage request and cleans up its session on cancel', async () => {
    const send = vi.fn();
    const abort = vi.fn();
    vi.stubGlobal(
      'XMLHttpRequest',
      class extends StorageRequest {
        override send = send;
        override abort = abort;
      },
    );
    mocks.reserve.mockResolvedValue({
      id: 'upload-1',
      multipart: false,
      partSizeBytes: 8 * 1024 * 1024,
    });
    mocks.sign.mockResolvedValue({
      url: 'https://storage.example.test/upload',
    });
    const file = new File(['Budget'], 'Budget.pdf', {
      type: 'application/pdf',
    });
    const upload = createChatUpload('thread-1', file);

    const result = expect(upload.start()).rejects.toMatchObject({
      name: 'AbortError',
    });
    await vi.waitFor(() => expect(send).toHaveBeenCalledOnce());
    upload.cancel();
    await vi.runAllTimersAsync();
    await result;

    expect(abort).toHaveBeenCalled();
    expect(mocks.complete).not.toHaveBeenCalled();
    expect(mocks.abort).toHaveBeenCalledWith('upload-1');
  });

  it.each([
    [404, 'SOURCE_UPLOAD_NOT_FOUND', false],
    [410, 'SOURCE_UPLOAD_EXPIRED', false],
    [404, 'SOURCE_UPLOAD_NOT_FOUND', true],
    [410, 'SOURCE_UPLOAD_EXPIRED', true],
  ] as const)(
    'preserves %s %s for multipart=%s through transfer and toast mapping',
    async (status, code, multipart) => {
      const original = new ApiError(status, { code });
      mocks.sign.mockRejectedValue(original);
      mocks.reserve.mockResolvedValue({
        id: 'upload-1',
        multipart,
        partSizeBytes: 8 * 1024 * 1024,
      });
      const file = new File(['Budget'], 'Budget.pdf', {
        type: 'application/pdf',
      });
      const upload = createChatUpload('thread-1', file);
      const outcome = upload.start().catch((error) => error as unknown);
      await vi.runAllTimersAsync();
      const error = await outcome;
      expect(error).toBe(original);
      handleSourceUploadError(error, t);
      expect(mocks.showError).toHaveBeenCalledWith(
        'sources.uploadInterruptedError',
      );
    },
  );
  it.each([
    [404, 'SOURCE_UPLOAD_NOT_FOUND'],
    [410, 'SOURCE_UPLOAD_EXPIRED'],
  ] as const)(
    'preserves %s %s when a later multipart part cannot be signed',
    async (status, code) => {
      const original = new ApiError(status, { code });
      mocks.sign.mockImplementation(
        async (_id, request: { method: string; partNumber?: number }) => {
          if (request.method === 'PUT' && request.partNumber === 2)
            throw original;
          return { url: 'https://storage.example.test/upload' };
        },
      );
      vi.stubGlobal('XMLHttpRequest', StorageRequest);
      mocks.reserve.mockResolvedValue({
        id: 'upload-1',
        multipart: true,
        partSizeBytes: 8 * 1024 * 1024,
      });
      const file = new File(
        [new Uint8Array(8 * 1024 * 1024 + 1)],
        'Budget.pdf',
        {
          type: 'application/pdf',
        },
      );
      const upload = createChatUpload('thread-1', file);
      const outcome = upload.start().catch((error) => error as unknown);
      await vi.runAllTimersAsync();
      const error = await outcome;
      expect(error).toBe(original);
      expect(mocks.sign).toHaveBeenCalledWith(
        'upload-1',
        expect.objectContaining({
          method: 'PUT',
          uploadId: 'multipart-1',
          partNumber: 2,
        }),
        { signal: expect.any(AbortSignal) },
      );
      handleSourceUploadError(error, t);
      expect(mocks.showError).toHaveBeenCalledWith(
        'sources.uploadInterruptedError',
      );
    },
  );
});
