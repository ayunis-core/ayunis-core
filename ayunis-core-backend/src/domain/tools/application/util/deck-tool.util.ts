import type { Logger } from '@nestjs/common';
import { ApplicationError } from 'src/common/errors/base.error';
import { ArtifactExpectedVersionMismatchError } from 'src/domain/artifacts/application/artifacts.errors';
import type {
  DeckChanges,
  DeckSlideOperation,
} from 'src/domain/artifacts/domain/value-objects/deck-content';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import type { EditDeckToolParameters } from 'src/domain/tools/domain/tools/edit-deck-tool.entity';

type OperationInput = EditDeckToolParameters['operations'][number];

/**
 * Errors a deck tool's input caused go back to the model, so it can correct
 * its call; the shared version conflict message would point to
 * read_document.
 */
export function toDeckToolError(
  error: unknown,
  toolName: string,
  logger: Logger,
): ToolExecutionFailedError {
  if (error instanceof ToolExecutionFailedError) return error;
  if (error instanceof ArtifactExpectedVersionMismatchError) {
    const { expectedVersion, actualVersion } = error.metadata ?? {};
    return new ToolExecutionFailedError({
      toolName,
      message:
        `Version conflict: you expected version ${String(expectedVersion)} but the deck is at version ${String(actualVersion)}. ` +
        'It has changed since you last saw it. Call read_deck to get its current version and the code of the slides you want to change, then retry.',
      exposeToLLM: true,
    });
  }
  if (error instanceof ApplicationError && error.statusCode < 500) {
    return new ToolExecutionFailedError({
      toolName,
      message: error.message,
      exposeToLLM: true,
    });
  }
  logger.error({ err: error }, `Failed to execute ${toolName} tool`);
  return new ToolExecutionFailedError({
    toolName,
    message: error instanceof Error ? error.message : 'Unknown error',
    exposeToLLM: false,
  });
}

function required<T>(
  value: T | undefined,
  field: string,
  operation: OperationInput,
  number: number,
): T {
  if (value === undefined) {
    throw new Error(`Operation ${number} (${operation.op}) needs ${field}.`);
  }
  return value;
}

function toOperation(
  input: OperationInput,
  number: number,
): DeckSlideOperation {
  const need = <T>(value: T | undefined, field: string) =>
    required(value, field, input, number);
  switch (input.op) {
    case 'add':
      return {
        kind: 'add',
        code: need(input.code, 'code'),
        position: input.position,
      };
    case 'replace':
      return {
        kind: 'replace',
        slideId: need(input.slide_id, 'slide_id'),
        code: need(input.code, 'code'),
      };
    case 'edit':
      return {
        kind: 'edit',
        slideId: need(input.slide_id, 'slide_id'),
        oldText: need(input.old_text, 'old_text'),
        newText: need(input.new_text, 'new_text'),
      };
    case 'delete':
      return { kind: 'delete', slideId: need(input.slide_id, 'slide_id') };
    case 'move':
      return {
        kind: 'move',
        slideId: need(input.slide_id, 'slide_id'),
        position: need(input.position, 'position'),
      };
  }
}

/** Fails with a message the model can act on when an operation lacks a field. */
export function toDeckOperations(
  operations: readonly OperationInput[],
  toolName: string,
): DeckSlideOperation[] {
  try {
    return operations.map((operation, index) =>
      toOperation(operation, index + 1),
    );
  } catch (error) {
    throw new ToolExecutionFailedError({
      toolName,
      message: error instanceof Error ? error.message : 'Invalid operation',
      exposeToLLM: true,
    });
  }
}

export function describeDeckChanges(changes: DeckChanges): string {
  const parts = [
    ['Added', changes.added],
    ['Changed', changes.changed],
    ['Deleted', changes.deleted],
    ['Moved', changes.moved],
  ] as const;
  const lines = parts
    .filter(([, ids]) => ids.length > 0)
    .map(([label, ids]) => `${label} slides: ${ids.join(', ')}.`);
  return lines.length > 0 ? lines.join(' ') : 'No slide changed.';
}
