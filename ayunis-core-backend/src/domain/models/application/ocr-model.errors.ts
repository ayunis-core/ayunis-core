import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';
import type { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';

export enum OcrModelErrorCode {
  OCR_MODEL_PROVIDER_NOT_SUPPORTED = 'OCR_MODEL_PROVIDER_NOT_SUPPORTED',
  MULTIPLE_OCR_MODELS_NOT_ALLOWED = 'MULTIPLE_OCR_MODELS_NOT_ALLOWED',
}

export class OcrModelProviderNotSupportedError extends ApplicationError {
  constructor(provider: ModelProvider, supported: readonly ModelProvider[]) {
    super(
      `OCR models must use provider '${supported.join("', '")}', received '${provider}'`,
      OcrModelErrorCode.OCR_MODEL_PROVIDER_NOT_SUPPORTED,
      400,
      { provider, supported: [...supported] },
    );
  }
}

export class MultipleOcrModelsNotAllowedError extends ApplicationError {
  constructor(metadata?: ErrorMetadata) {
    super(
      'Multiple OCR models are not allowed',
      OcrModelErrorCode.MULTIPLE_OCR_MODELS_NOT_ALLOWED,
      400,
      metadata,
    );
  }
}
