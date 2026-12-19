import type { ColorScheme } from '@ayunis/artifact-sandbox/srcdoc';

/** What `check_artifact` needs from the open chat. */
export interface ArtifactCheckContext {
  readonly colorScheme: ColorScheme;
  readonly language: string;
  /** Only for a model that can view images, outside anonymous chats. */
  readonly screenshot: boolean;
  readonly signal: AbortSignal;
}

/** The check's text for the model and the screenshots that go along. */
export interface ArtifactCheckOutcome {
  readonly result: string;
  readonly screenshots: readonly File[];
}

export function textOutcome(result: string): ArtifactCheckOutcome {
  return { result, screenshots: [] };
}
