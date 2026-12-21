import type { ToolUseMessageContentResponseDto } from '@ayunis/api-client/schemas';
import type { ComponentType } from 'react';

/** Why a call failed, as the error code the backend stored, when known. */
export interface ToolCallFailure {
  readonly errorCode?: string;
}

export interface ToolCardProps {
  readonly toolUse: ToolUseMessageContentResponseDto;
  readonly result?: string;
  /** Set only for tools whose action has a `failedLabelKey`. */
  readonly failure?: ToolCallFailure;
  readonly isStreaming: boolean;
  readonly threadId?: string;
  readonly onOpenArtifact?: (artifactId: string) => void;
  readonly index: number;
}

export interface ToolAction {
  readonly labelKey: string;
  /** Opts the tool into a failed state; without it a failed call looks finished. */
  readonly failedLabelKey?: string;
  readonly targetParams?: readonly string[];
  readonly listTargetParam?: string;
}

export interface ToolCardRegistration<ArtifactFamily extends string = string> {
  readonly render: ComponentType<ToolCardProps>;
  readonly action?: ToolAction;
  readonly createsArtifact?: boolean;
  readonly artifactFamily?: ArtifactFamily;
  /** Recognizes failed results stored before results recorded `isError`. */
  readonly isLegacyFailure?: (result: string) => boolean;
}

export function createToolCardRegistry<ArtifactFamily extends string = string>(
  registrations: Readonly<Record<string, ToolCardRegistration<ArtifactFamily>>>,
): ReadonlyMap<string, ToolCardRegistration<ArtifactFamily>> {
  return new Map(Object.entries(registrations));
}
