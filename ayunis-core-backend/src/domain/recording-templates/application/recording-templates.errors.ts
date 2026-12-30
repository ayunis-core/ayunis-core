import {
  RecordingTemplateError,
  RecordingTemplateErrorCode,
} from 'src/domain/recording-templates/domain/recording-templates.errors';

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
