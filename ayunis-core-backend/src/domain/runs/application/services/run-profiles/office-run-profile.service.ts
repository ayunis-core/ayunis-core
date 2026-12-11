import { SURFACE_REGISTRY } from 'src/config/surface-registry';
import type { RunCapability } from 'src/domain/runs/application/models/run-capabilities/run-capability.model';
import {
  AYUNIS_PREAMBLE,
  DONE_WHEN_MODEL_STOPS,
  eager,
  type ProfileCapability,
  type RunCompletionPolicy,
  type RunProfile,
} from 'src/domain/runs/application/models/run-profiles/run-profile.model';

export type OfficeRunProfileSurface = 'outlook' | 'excel' | 'word';

export class OfficeRunProfile implements RunProfile {
  readonly id;
  readonly preamble = AYUNIS_PREAMBLE;
  readonly closing = 'You are now ready to assist the user.';
  readonly completionPolicy: RunCompletionPolicy = DONE_WHEN_MODEL_STOPS;
  readonly maxIterations = 50;
  readonly asksForToolConfirmation = true;
  readonly capabilities: readonly ProfileCapability[];

  constructor(
    surface: OfficeRunProfileSurface,
    capabilities: readonly RunCapability[],
  ) {
    this.id = SURFACE_REGISTRY[surface].run.profile.id;
    this.capabilities = eager(...capabilities);
  }
}
