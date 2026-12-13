import { RecordingTooLongError } from 'src/domain/transcriptions/application/transcription.errors';
import { classifySourceProcessingError } from './classify-source-processing-error.util';
import { SourceProcessingErrorCode as Code } from 'src/domain/sources/domain/source-processing-error-code.enum';
import {
  EmptyOcrResultError,
  DocumentImageTooLargeError,
  TooManyPagesError,
  UnprocessableDocumentError,
  DocumentConversionTimeoutError,
  FileRetrieverUnauthorizedError,
  DocumentConversionUnavailableError,
} from 'src/domain/retrievers/file-retrievers/application/file-retriever.errors';
import {
  EmptyFileDataError,
  SpreadsheetParseTimeoutError,
  SpreadsheetTooLargeError,
} from 'src/domain/sources/application/sources.errors';
import {
  ProviderServerError,
  ProviderTimeoutError,
} from 'src/common/errors/provider.errors';
import {
  StorageUnavailableError,
  UploadFailedError,
} from 'src/domain/storage/application/storage.errors';

import {
  ApiKeyCreditLimitExceededError,
  TeamCreditLimitExceededError,
  UserCreditLimitExceededError,
} from 'src/iam/credit-limits/application/credit-limits.errors';
import {
  CreditBudgetExceededError,
  NoActiveSubscriptionError,
} from 'src/iam/subscriptions/application/subscription.errors';
import { TrialCreditsExhaustedError } from 'src/iam/trials/application/trial.errors';

describe('classifySourceProcessingError', () => {
  it.each([
    [
      new UnprocessableDocumentError('Different provider wording'),
      Code.DOCUMENT_UNREADABLE,
    ],
    [new EmptyOcrResultError(), Code.DOCUMENT_EMPTY],
    [new DocumentImageTooLargeError(), Code.DOCUMENT_IMAGE_TOO_LARGE],
    [new EmptyFileDataError('invoices.csv'), Code.DOCUMENT_EMPTY],
    [
      new TooManyPagesError({ pageCount: 120, maxPages: 100 }),
      Code.DOCUMENT_PAGE_LIMIT_EXCEEDED,
    ],
    [
      new RecordingTooLongError(
        'Recording of 12000 s exceeds the 10800 s limit',
      ),
      Code.RECORDING_TOO_LONG,
    ],
    [new SpreadsheetTooLargeError(5_000_000), Code.SPREADSHEET_TOO_LARGE],
    [new CreditBudgetExceededError(), Code.CREDIT_BUDGET_EXCEEDED],
    [new UserCreditLimitExceededError(), Code.CREDIT_BUDGET_EXCEEDED],
    [new TeamCreditLimitExceededError(), Code.CREDIT_BUDGET_EXCEEDED],
    [new ApiKeyCreditLimitExceededError(), Code.CREDIT_BUDGET_EXCEEDED],
    [new TrialCreditsExhaustedError(), Code.TRIAL_CREDITS_EXHAUSTED],
    [new NoActiveSubscriptionError(), Code.NO_ACTIVE_SUBSCRIPTION],
    [
      new ProviderTimeoutError({ provider: 'mistral' }),
      Code.PROCESSING_TIMEOUT,
    ],
    [new SpreadsheetParseTimeoutError(60_000), Code.PROCESSING_TIMEOUT],
    [new DocumentConversionTimeoutError('slow.docx'), Code.PROCESSING_TIMEOUT],
    [
      new ProviderServerError({ provider: 'mistral' }),
      Code.PROCESSING_UNAVAILABLE,
    ],
    [
      new DocumentConversionUnavailableError('invoice.docx'),
      Code.PROCESSING_UNAVAILABLE,
    ],
    [
      new StorageUnavailableError({
        diagnostics: { upstreamCode: 'SlowDown' },
      }),
      Code.PROCESSING_UNAVAILABLE,
    ],
    [new UploadFailedError(), Code.PROCESSING_FAILED],
    [new FileRetrieverUnauthorizedError(), Code.PROCESSING_FAILED],
    [new Error('The document could not be processed'), Code.PROCESSING_FAILED],
    ['Processing timed out', Code.PROCESSING_FAILED],
    [undefined, Code.PROCESSING_FAILED],
  ])(
    'classifies typed errors without inspecting their message: %s',
    (error, code) => {
      expect(classifySourceProcessingError(error)).toBe(code);
    },
  );
});
