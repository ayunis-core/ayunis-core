import type { UUID } from 'crypto';
import { ApplicationError } from 'src/common/errors/base.error';
import type { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';

export enum OcrModelCatalogErrorCode {
  OCR_MODEL_PROVIDER_NOT_SUPPORTED = 'OCR_MODEL_PROVIDER_NOT_SUPPORTED',
  OCR_MODEL_NOT_PERMITTABLE = 'OCR_MODEL_NOT_PERMITTABLE',
}

export class OcrModelProviderNotSupportedError extends ApplicationError {
  constructor(provider: ModelProvider, supported: readonly ModelProvider[]) {
    super(
      `OCR models must use provider '${supported.join("', '")}', received '${provider}'`,
      OcrModelCatalogErrorCode.OCR_MODEL_PROVIDER_NOT_SUPPORTED,
      400,
      { provider, supported: [...supported] },
    );
  }
}

// Org permits for OCR models arrive with AYC-2451; until then a permit could
// not be read back.
export class OcrModelNotPermittableError extends ApplicationError {
  constructor(modelId: UUID) {
    super(
      'OCR models cannot be permitted to an organization yet',
      OcrModelCatalogErrorCode.OCR_MODEL_NOT_PERMITTABLE,
      400,
      { modelId },
    );
  }
}
