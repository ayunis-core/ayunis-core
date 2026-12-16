export const CHECK_VIEWPORT = { width: 1280, height: 800 } as const;
export const CHECK_READY_TIMEOUT_MS = 15_000;

/** What the sandbox reported while a check rendered an artifact version. */
export interface JsxCheckRender {
  /** Whether the component rendered with its data before the timeout. */
  readonly rendered: boolean;
  readonly errors: readonly string[];
  /** Names the first render read with `useData` and got no rows for. */
  readonly unavailableReads: readonly string[];
  /** Null when none was asked for or it could not be taken. */
  readonly screenshot: Blob | null;
}
