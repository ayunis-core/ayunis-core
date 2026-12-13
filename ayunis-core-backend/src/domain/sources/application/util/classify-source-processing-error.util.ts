import {
  ProviderTimeoutError,
  ProviderUnavailableError,
} from 'src/common/errors/provider.errors';
import {
  DocumentConversionTimeoutError,
  DocumentConversionUnavailableError,
  DocumentImageTooLargeError,
  EmptyOcrResultError,
  TooManyPagesError,
  UnprocessableDocumentError,
} from 'src/domain/retrievers/file-retrievers/application/file-retriever.errors';
import {
  EmptyFileDataError,
  SpreadsheetParseTimeoutError,
  SpreadsheetTooLargeError,
} from 'src/domain/sources/application/sources.errors';
import { SourceProcessingErrorCode as Code } from 'src/domain/sources/domain/source-processing-error-code.enum';
import { StorageUnavailableError } from 'src/domain/storage/application/storage.errors';
import { RecordingTooLongError } from 'src/domain/transcriptions/application/transcription.errors';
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

type ErrorClass = abstract new (...args: never[]) => unknown;

// Ordered: a subclass must come before its parent (the conversion timeout
// and the oversized image are UnprocessableDocumentErrors but are not shown as
// unreadable).
const CLASSIFICATION: ReadonlyArray<[ErrorClass, Code]> = [
  [TooManyPagesError, Code.DOCUMENT_PAGE_LIMIT_EXCEEDED],
  [RecordingTooLongError, Code.RECORDING_TOO_LONG],
  [SpreadsheetTooLargeError, Code.SPREADSHEET_TOO_LARGE],
  [CreditBudgetExceededError, Code.CREDIT_BUDGET_EXCEEDED],
  [UserCreditLimitExceededError, Code.CREDIT_BUDGET_EXCEEDED],
  [TeamCreditLimitExceededError, Code.CREDIT_BUDGET_EXCEEDED],
  [ApiKeyCreditLimitExceededError, Code.CREDIT_BUDGET_EXCEEDED],
  [TrialCreditsExhaustedError, Code.TRIAL_CREDITS_EXHAUSTED],
  [NoActiveSubscriptionError, Code.NO_ACTIVE_SUBSCRIPTION],
  [EmptyOcrResultError, Code.DOCUMENT_EMPTY],
  [EmptyFileDataError, Code.DOCUMENT_EMPTY],
  [DocumentConversionTimeoutError, Code.PROCESSING_TIMEOUT],
  [DocumentImageTooLargeError, Code.DOCUMENT_IMAGE_TOO_LARGE],
  [UnprocessableDocumentError, Code.DOCUMENT_UNREADABLE],
  [ProviderTimeoutError, Code.PROCESSING_TIMEOUT],
  [SpreadsheetParseTimeoutError, Code.PROCESSING_TIMEOUT],
  [ProviderUnavailableError, Code.PROCESSING_UNAVAILABLE],
  [DocumentConversionUnavailableError, Code.PROCESSING_UNAVAILABLE],
  [StorageUnavailableError, Code.PROCESSING_UNAVAILABLE],
];

export function classifySourceProcessingError(error: unknown): Code {
  const match = CLASSIFICATION.find(([type]) => error instanceof type);
  return match ? match[1] : Code.PROCESSING_FAILED;
}
