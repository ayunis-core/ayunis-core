import type { Message } from 'src/domain/messages/domain/message.entity';
import type { PiiCategory } from 'src/common/anonymization/domain/pii-category.enum';
import type { CompactionStatus } from 'src/domain/runs/domain/run-compaction-status';
import type { FairUseNotice } from 'src/domain/runs/domain/run-fair-use-notice';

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
  | RunIntegrationWarningEvent
  | RunFairUseNoticeEvent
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

export interface RunFairUseNoticeEvent extends FairUseNotice {
  type: 'fair_use_notice';
  threadId: string;
  timestamp: string;
}

export interface RunCompactionEvent {
  type: 'compaction';
  threadId: string;
  status: CompactionStatus;
  timestamp: string;
}
