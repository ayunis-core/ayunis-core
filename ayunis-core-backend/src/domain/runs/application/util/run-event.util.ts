import { RunIntegrationWarning } from 'src/domain/runs/domain/run-integration-warning';
import { RunCompactionStatus } from 'src/domain/runs/domain/run-compaction-status';
import { RunSourceImport } from 'src/domain/runs/domain/run-source-import';
import type { UUID } from 'crypto';
import {
  ApplicationError,
  INTERNAL_SERVER_ERROR_MESSAGE,
} from 'src/common/errors/base.error';
import type {
  RunCompactionEvent,
  RunErrorEvent,
  RunIntegrationWarningEvent,
  RunMasksEvent,
  RunMessageEvent,
  RunSessionEvent,
  RunSourceImportEvent,
} from 'src/domain/runs/application/models/run-events.model';
import {
  RunPiiMasksUpdate,
  type RunStreamItem,
} from 'src/domain/runs/domain/run-pii-masks-update.entity';

export function runSessionEvent(
  threadId: UUID,
  streaming: boolean,
): RunSessionEvent {
  return {
    type: 'session',
    streaming,
    threadId,
    timestamp: new Date().toISOString(),
  };
}

export function runStreamItemEvent(
  item: RunStreamItem,
  threadId: UUID,
):
  | RunMasksEvent
  | RunMessageEvent
  | RunIntegrationWarningEvent
  | RunCompactionEvent
  | RunSourceImportEvent {
  if (item instanceof RunSourceImport)
    return {
      type: 'source_import',
      threadId,
      status: item.status,
      sources: [...item.sources],
      timestamp: new Date().toISOString(),
    };
  if (item instanceof RunCompactionStatus)
    return {
      type: 'compaction',
      threadId,
      status: item.status,
      timestamp: new Date().toISOString(),
    };
  if (item instanceof RunIntegrationWarning)
    return {
      type: 'integration_warning',
      threadId,
      timestamp: new Date().toISOString(),
      ...item.integration,
    };
  if (item instanceof RunPiiMasksUpdate) return runMasksEvent(item, threadId);
  return {
    type: 'message',
    message: item,
    threadId,
    timestamp: new Date().toISOString(),
  };
}

function runMasksEvent(item: RunPiiMasksUpdate, threadId: UUID): RunMasksEvent {
  return {
    type: 'masks',
    threadId,
    masks: item.masks.map((mask) => ({
      id: mask.id,
      token: mask.token,
      value: mask.value,
      category: mask.category,
      unmasked: mask.unmasked,
    })),
    timestamp: new Date().toISOString(),
  };
}

/** 5xx messages and metadata stay server-side. */
export function runErrorEvent(error: unknown, threadId: UUID): RunErrorEvent {
  const clientError =
    error instanceof ApplicationError ? error.toClientResponse() : undefined;
  return {
    type: 'error',
    message: clientError?.message ?? INTERNAL_SERVER_ERROR_MESSAGE,
    threadId,
    timestamp: new Date().toISOString(),
    code: clientError?.code ?? 'EXECUTION_ERROR',
    details: clientError?.metadata,
  };
}
