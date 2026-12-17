import type { IntegrationWarning } from 'src/domain/runs/domain/run-integration-warning';
import type { RunFairUseNotice } from 'src/domain/runs/domain/run-fair-use-notice';
import type { Message } from 'src/domain/messages/domain/message.entity';
import type { ThreadPiiMask } from 'src/domain/thread-pii-masks/domain/thread-pii-mask.entity';
import type { UUID } from 'crypto';
import type {
  RunToolDecisionsInput,
  RunToolResultInput,
} from 'src/domain/runs/domain/run-input.entity';

/** Registers a message the run persisted, for cleanup if the run fails. */
export type OwnMessage = (messageId: UUID) => void;

export interface SeededInput {
  integrationWarnings?: readonly IntegrationWarning[];
  /** A tool call settled while seeding was refused by fair use. */
  fairUseNotice?: RunFairUseNotice;
  messages: Message[];
  masks: ThreadPiiMask[] | null;
}

export interface PreparedToolResultInput {
  input: RunToolResultInput | RunToolDecisionsInput;
  masks: ThreadPiiMask[] | null;
}
