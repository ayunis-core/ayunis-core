import { createInstance, type TFunction } from 'i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import de from '@/shared/locales/de/common.json';
import handleSourceUploadError from './handle-source-upload-error';

const { extractErrorData, showError } = vi.hoisted(() => ({
  extractErrorData: vi.fn(),
  showError: vi.fn(),
}));

vi.mock('@/shared/api/extract-error-data', () => ({
  default: extractErrorData,
}));
vi.mock('@/shared/lib/toast', () => ({ showError }));

const t = ((key: string) => key) as TFunction;
const i18n = createInstance();
await i18n.init({ lng: 'de', resources: { de: { common: de } } });

describe('handleSourceUploadError', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows the unreadable-file message for malformed spreadsheets', () => {
    extractErrorData.mockReturnValue({ code: 'UNPROCESSABLE_SPREADSHEET' });

    handleSourceUploadError(new Error('upload failed'), t, i18n);

    expect(showError).toHaveBeenCalledWith('sources.fileSourceUnreadableError');
  });

  it('shows the service-busy message when object storage is temporarily unavailable', () => {
    extractErrorData.mockReturnValue({ code: 'STORAGE_UNAVAILABLE' });

    handleSourceUploadError(new Error('upload failed'), t, i18n);

    expect(showError).toHaveBeenCalledWith(
      'sources.fileSourceServiceBusyError',
    );
  });

  it('shows the too-large message for a 413 without an error code', () => {
    extractErrorData.mockReturnValue({ code: 'UNKNOWN_ERROR', status: 413 });

    handleSourceUploadError(new Error('upload failed'), t, i18n);

    expect(showError).toHaveBeenCalledWith('sources.fileSourceTooLargeError');
  });

  it.each([
    'EMBEDDINGS_PROVIDER_NOT_FOUND',
    'EMBEDDINGS_PROVIDER_NOT_AVAILABLE',
  ])(
    'shows the unusable-embedding-model message instead of the generic error for %s',
    (code) => {
      extractErrorData.mockReturnValue({ code });

      handleSourceUploadError(new Error('upload failed'), t, i18n);

      expect(showError).toHaveBeenCalledWith(
        'sources.embeddingModelUnavailableError',
      );
    },
  );

  it('tells a user refused by fair use when uploads are available again instead of the generic error', () => {
    extractErrorData.mockReturnValue({
      code: 'FAIR_USE_LIMIT_REACHED',
      status: 429,
      metadata: { availableAt: '2026-12-16T13:30:00.000Z', window: 'short' },
    });

    handleSourceUploadError(new Error('upload failed'), t, i18n);

    const [message] = showError.mock.calls[0] as [string];
    expect(message).toContain('in den letzten Stunden');
    expect(message).toContain('wieder verfügbar');
  });
});
