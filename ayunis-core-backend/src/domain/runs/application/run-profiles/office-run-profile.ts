import { SURFACE_REGISTRY } from 'src/config/surface-registry';
import type { RunCapability } from 'src/domain/runs/application/run-capabilities/run-capability';
import {
  AYUNIS_PREAMBLE,
  DONE_WHEN_MODEL_STOPS,
  type RunCompletionPolicy,
  type RunProfile,
} from './run-profile';

export type OfficeRunProfileSurface = 'outlook' | 'excel' | 'word';

export class OfficeRunProfile implements RunProfile {
  readonly id;
  readonly preamble = AYUNIS_PREAMBLE;
  readonly closing = 'You are now ready to assist the user.';
  readonly completionPolicy: RunCompletionPolicy = DONE_WHEN_MODEL_STOPS;
  readonly maxIterations = 50;
  readonly asksForToolConfirmation = true;

  constructor(
    surface: OfficeRunProfileSurface,
    readonly capabilities: readonly RunCapability[],
  ) {
    this.id = SURFACE_REGISTRY[surface].run.profile.id;
  }
}
