import { Inject, Injectable } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import retrievalConfig from 'src/config/retrieval.config';
import { GetPermittedOcrModelUseCase } from 'src/domain/models/application/use-cases/get-permitted-ocr-model/get-permitted-ocr-model.use-case';
import type { OcrModel } from 'src/domain/models/domain/models/ocr.model';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { FileRetrieverProviderNotAvailableError } from 'src/domain/retrievers/file-retrievers/application/file-retriever.errors';
import { FileRetrieverType } from 'src/domain/retrievers/file-retrievers/domain/value-objects/file-retriever-type.enum';

export interface OcrEngine {
  readonly handler: FileRetrieverType;
  /** Provider model ID; the handler's default model when absent. */
  readonly model?: string;
}

/**
 * The OCR a document is read with: the org's OCR model, otherwise Mistral's
 * default model. `null` when that provider has no credentials, so PDFs are
 * parsed locally as without OCR.
 */
@Injectable()
export class OcrModelResolver {
  constructor(
    private readonly getPermittedOcrModelUseCase: GetPermittedOcrModelUseCase,
    @Inject(retrievalConfig.KEY)
    private readonly config: ConfigType<typeof retrievalConfig>,
  ) {}

  /** `forOrg` is false for work without an org context, e.g. done on behalf of the platform. */
  async resolve(forOrg: boolean): Promise<OcrEngine | null> {
    const permit = forOrg
      ? await this.getPermittedOcrModelUseCase.execute()
      : null;
    return permit ? this.engineFor(permit.model) : this.mistral();
  }

  // A model of a provider this module cannot reach fails instead of falling
  // back: the org chose where its documents go.
  private engineFor(model: OcrModel): OcrEngine | null {
    if (model.provider === ModelProvider.MISTRAL) {
      return this.mistral(model.name);
    }
    throw new FileRetrieverProviderNotAvailableError(model.provider);
  }

  private mistral(model?: string): OcrEngine | null {
    if (!this.config.mistral.apiKey) return null;
    return { handler: FileRetrieverType.MISTRAL, model };
  }
}
