import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';

export enum RecordingTemplateErrorCode {
  RECORDING_TEMPLATE_NOT_FOUND = 'RECORDING_TEMPLATE_NOT_FOUND',
  BUILT_IN_READ_ONLY = 'RECORDING_TEMPLATE_BUILT_IN_READ_ONLY',
  NOT_ALLOWED_AS_DEFAULT = 'RECORDING_TEMPLATE_NOT_ALLOWED_AS_DEFAULT',
  DEFAULT_OWNER_NOT_FOUND = 'RECORDING_TEMPLATE_DEFAULT_OWNER_NOT_FOUND',
  NOT_USABLE = 'RECORDING_TEMPLATE_NOT_USABLE',
  UNEXPECTED_RECORDING_TEMPLATE_ERROR = 'UNEXPECTED_RECORDING_TEMPLATE_ERROR',
}

export abstract class RecordingTemplateError extends ApplicationError {
  constructor(
    message: string,
    code: RecordingTemplateErrorCode,
    statusCode: number = 400,
    metadata?: ErrorMetadata,
  ) {
    super(message, code, statusCode, metadata);
  }
}

/** The built-in template can be read and copied, but not changed. */
export class BuiltInRecordingTemplateReadOnlyError extends RecordingTemplateError {
  constructor() {
    super(
      'The built-in template cannot be changed or deleted',
      RecordingTemplateErrorCode.BUILT_IN_READ_ONLY,
      403,
    );
  }
}
