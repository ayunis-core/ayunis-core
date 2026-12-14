import { Injectable } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { classifySourceProcessingError } from 'src/domain/sources/application/util/classify-source-processing-error.util';
import { UnexpectedSourceError } from 'src/domain/sources/application/sources.errors';
import type { SourceProcessingErrorCode } from 'src/domain/sources/domain/source-processing-error-code.enum';
import { ClassifySourceProcessingErrorQuery } from './classify-source-processing-error.query';

/**
 * The processing error code of documents for a failure, for callers that
 * settle a document's processing outside this module (the sync engine).
 */
@Injectable()
export class ClassifySourceProcessingErrorUseCase {
  @HandleUnexpectedErrors(UnexpectedSourceError)
  execute(
    query: ClassifySourceProcessingErrorQuery,
  ): Promise<SourceProcessingErrorCode> {
    return Promise.resolve(classifySourceProcessingError(query.error));
  }
}
