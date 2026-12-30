import type { WorkspaceToolErrorCode, WorkspaceToolResult } from './contracts';

/** An expected failure that becomes an error result for the model. */
export class ToolFailure extends Error {
  constructor(
    readonly code: WorkspaceToolErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ToolFailure';
  }
}

export function success(text: string): WorkspaceToolResult {
  return { text, isError: false };
}

export function failure(
  code: WorkspaceToolErrorCode,
  text: string,
): WorkspaceToolResult {
  return { text, isError: true, errorCode: code };
}

export const ABORTED_RESULT = failure(
  'aborted',
  'The operation was cancelled.',
);

export const MUTATION_ABORTED_RESULT = failure(
  'aborted',
  'The operation was cancelled. A write that had already started may have completed; read the file to check.',
);
