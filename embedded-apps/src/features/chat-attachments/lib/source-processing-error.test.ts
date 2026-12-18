import { describe, expect, it } from 'vitest';
import { SourceProcessingErrorCode as Code } from '@/shared/api/schemas';
import {
  getSourceProcessingErrorKey,
  getSourceProcessingErrorReason,
} from '@/features/chat-attachments/lib/source-processing-error';

describe('getSourceProcessingErrorKey', () => {
  it.each([
    [Code.DOCUMENT_UNREADABLE, 'unreadable'],
    [Code.DOCUMENT_EMPTY, 'empty'],
    [Code.PROCESSING_TIMEOUT, 'timeout'],
    [Code.DOCUMENT_PAGE_LIMIT_EXCEEDED, 'tooManyPages'],
    [Code.DOCUMENT_IMAGE_TOO_LARGE, 'imageTooLarge'],
    [Code.RECORDING_TOO_LONG, 'recordingTooLong'],
    [Code.SPREADSHEET_TOO_LARGE, 'spreadsheetTooLarge'],
    [Code.CREDIT_BUDGET_EXCEEDED, 'creditBudgetExceeded'],
    [Code.PROCESSING_UNAVAILABLE, 'unavailable'],
    [Code.PROCESSING_FAILED, 'failed'],
    [undefined, 'failed'],
    ['FUTURE_CODE' as Code, 'failed'],
    ['__proto__' as Code, 'failed'],
    ['The document could not be processed' as Code, 'failed'],
  ])('maps %s to localized %s guidance', (code, reason) => {
    expect(getSourceProcessingErrorReason(code)).toBe(reason);
    expect(getSourceProcessingErrorKey(code)).toBe(
      `sources.processingErrors.${reason}`,
    );
  });
});
