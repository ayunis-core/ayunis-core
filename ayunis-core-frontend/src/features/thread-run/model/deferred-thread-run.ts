import { chatRuntime } from './chat-runtime';

export const {
  deferThreadRun,
  takeInterruptedThreadRunText,
  getDeferredThreadRun,
  startDeferredThreadRun,
  cancelDeferredThreadRun,
} = chatRuntime.runs;
