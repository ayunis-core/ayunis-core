import type { ToolCallDecisionDto } from '@ayunis/api-client/schemas';

export interface RunMessagePayload {
  threadId: string;
  text?: string;
  images?: File[];
  imageAltTexts?: string[];
  toolResult?: {
    toolId: string;
    toolName: string;
    result: string;
  };
  decisions?: ToolCallDecisionDto[];
  skillId?: string;
  regenerate?: boolean;
  streaming?: boolean;
}

export interface RunEndpoints {
  send: (payload: RunMessagePayload, signal: AbortSignal) => Promise<Response>;
  follow?: (threadId: string, signal: AbortSignal) => Promise<Response>;
  cancel?: (threadId: string) => Promise<unknown>;
}
