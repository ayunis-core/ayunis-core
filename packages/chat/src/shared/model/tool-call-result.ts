import { createContext, useContext } from 'react';
import type { ToolCallRef } from '#/engine/tools/client-tool-call.ts';

export type { ToolCallRef };

/**
 * How a tool card hands its call back to the model: the result it posts
 * resumes the run, which ended on the call.
 */
export interface ToolCallResultSubmission {
  /** False while a run is active, so a result cannot overlap it. */
  readonly canSubmit: boolean;
  readonly submit: (call: ToolCallRef, result: string) => void;
}

const UNAVAILABLE: ToolCallResultSubmission = {
  canSubmit: false,
  submit: () => undefined,
};

export const ToolCallResultContext =
  createContext<ToolCallResultSubmission>(UNAVAILABLE);

export function useToolCallResult(): ToolCallResultSubmission {
  return useContext(ToolCallResultContext);
}
