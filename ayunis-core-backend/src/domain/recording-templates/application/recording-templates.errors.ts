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

export class RecordingTemplateNotFoundError extends RecordingTemplateError {
  constructor(templateId: string) {
    super(
      `Recording template with ID '${templateId}' not found`,
      RecordingTemplateErrorCode.RECORDING_TEMPLATE_NOT_FOUND,
      404,
      { templateId },
    );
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

/** The template is readable but not one the owner may default to. */
export class RecordingTemplateNotAllowedAsDefaultError extends RecordingTemplateError {
  constructor(templateId: string, ownerType: string) {
    super(
      `Recording template '${templateId}' cannot be the default of this ${ownerType} owner`,
      RecordingTemplateErrorCode.NOT_ALLOWED_AS_DEFAULT,
      400,
      { templateId, ownerType },
    );
  }
}

/** The team or workspace whose default was asked for is not visible to the user. */
export class RecordingTemplateDefaultOwnerNotFoundError extends RecordingTemplateError {
  constructor() {
    super(
      'The owner of this default was not found',
      RecordingTemplateErrorCode.DEFAULT_OWNER_NOT_FOUND,
      404,
    );
  }
}

/** A workspace template chosen for a meeting outside that workspace. */
export class RecordingTemplateNotUsableError extends RecordingTemplateError {
  constructor(templateId: string) {
    super(
      `Recording template '${templateId}' can only be used for meetings of its workspace`,
      RecordingTemplateErrorCode.NOT_USABLE,
      400,
      { templateId },
    );
  }
}

export class UnexpectedRecordingTemplateError extends RecordingTemplateError {
  constructor(cause: Error) {
    super(
      'Unexpected error occurred',
      RecordingTemplateErrorCode.UNEXPECTED_RECORDING_TEMPLATE_ERROR,
      500,
    );
    this.cause = cause;
  }
}
