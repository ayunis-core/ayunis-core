import { expect, it, vi } from 'vitest';
import { SourceFileTransfer } from './source-file-transfer';

type ProgressListener = (
  file: unknown,
  progress: { bytesUploaded: number; bytesTotal: number },
) => void;

const uppy = vi.hoisted(() => ({
  reportedBytes: [] as number[],
  events: [] as (number | 'stored')[],
}));

vi.mock('@uppy/aws-s3', () => ({ default: class {} }));
vi.mock('@uppy/core', () => ({
  default: class {
    private onProgress?: ProgressListener;

    use() {}
    addFile() {}
    cancelAll() {}
    destroy() {}

    on(event: string, listener: ProgressListener) {
      if (event === 'upload-progress') this.onProgress = listener;
    }

    upload() {
      for (const bytesUploaded of uppy.reportedBytes) {
        this.onProgress?.({}, { bytesUploaded, bytesTotal: 100 });
      }
      uppy.events.push('stored');
      return Promise.resolve({ successful: [{}] });
    }
  },
}));

it('never reports progress going backwards and reaches 1 only once storage confirms', async () => {
  // A retried part restarts its byte count, and Uppy can report every byte
  // sent before storage has answered.
  uppy.reportedBytes = [40, 80, 20, 60, 100];

  const transfer = new SourceFileTransfer({
    file: new File(['x'], 'sample.txt'),
    session: { id: 'upload', multipart: true, partSizeBytes: 10 },
    signal: new AbortController().signal,
    onTransferProgress: (fraction) => uppy.events.push(fraction),
    sign: async () => ({ url: 'https://storage.example/upload' }),
  });

  await transfer.run();

  expect(uppy.events).toEqual([0.4, 0.8, 'stored', 1]);
});
