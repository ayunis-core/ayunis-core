import type { Message } from 'src/domain/messages/domain/message.entity';
import type { PiiCategory } from 'src/common/anonymization/domain/pii-category.enum';
import type { CompactionStatus } from 'src/domain/runs/domain/run-compaction-status';
import type {
  ImportedSource,
  SourceImportStatus,
} from 'src/domain/runs/domain/run-source-import';

export interface RunSessionEvent {
  type: 'session';
  streaming: boolean;
  threadId: string;
  timestamp: string;
}

export interface RunMessageEvent {
  type: 'message';
  message: Message;
  threadId: string;
  timestamp: string;
}

export interface RunErrorEvent {
  type: 'error';
  message: string;
  threadId: string;
  timestamp: string;
  code: string;
  details?: Record<string, unknown>;
}

export interface RunThreadEvent {
  type: 'thread';
  threadId: string;
  updateType: 'title_updated';
  title: string;
  timestamp: string;
}

export interface RunMaskPayload {
  id: string;
  token: string;
  value: string;
  category: PiiCategory;
  unmasked: boolean;
}

export interface RunMasksEvent {
  type: 'masks';
  threadId: string;
  /** Full mask dictionary of the thread (idempotent to re-apply). */
  masks: RunMaskPayload[];
  timestamp: string;
}

export type RunEvent =
  | RunCompactionEvent
  | RunSourceImportEvent
  | RunIntegrationWarningEvent
  | RunSessionEvent
  | RunMessageEvent
  | RunErrorEvent
  | RunThreadEvent
  | RunMasksEvent;

export interface RunIntegrationWarningEvent {
  type: 'integration_warning';
  threadId: string;
  timestamp: string;
  integrationId: string;
  integrationName: string;
}

export interface RunCompactionEvent {
  type: 'compaction';
  threadId: string;
  status: CompactionStatus;
  timestamp: string;
}

export interface RunSourceImportEvent {
  type: 'source_import';
  threadId: string;
  status: SourceImportStatus;
  /** Empty once the import ended. */
  sources: ImportedSource[];
  timestamp: string;
}
