import type { RunInput } from 'src/domain/runs/domain/run-input.entity';
import type { RunProfileInput } from 'src/domain/runs/application/models/run-profiles/run-profile-input.model';
import type { UUID } from 'crypto';
import type { LanguageModel } from 'src/domain/models/domain/models/language.model';

export class ExecuteRunCommand {
  readonly threadId: UUID;
  // input is separate from thread because tool results need to be
  // stored alongside results from tools collected by the run
  readonly input: RunInput;
  readonly profile: RunProfileInput;
  // Enable streaming mode for real-time responses
  readonly streaming?: boolean;
  readonly signal?: AbortSignal;
  /** Called once the run's model is admitted, before the stream is returned. */
  readonly onModelAdmitted?: (model: LanguageModel) => void;

  constructor(params: {
    threadId: UUID;
    input: RunInput;
    profile: RunProfileInput;
    streaming?: boolean;
    signal?: AbortSignal;
    onModelAdmitted?: (model: LanguageModel) => void;
  }) {
    this.threadId = params.threadId;
    this.input = params.input;
    this.profile = params.profile;
    this.streaming = true;
    this.signal = params.signal;
    this.onModelAdmitted = params.onModelAdmitted;
  }
}
