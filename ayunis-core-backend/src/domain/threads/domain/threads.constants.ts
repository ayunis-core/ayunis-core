export const ThreadsConstants = {
  DEFAULT_LIMIT: 50,
  MAX_LIMIT: 1000,
  MAX_SOURCES: 50,
  /**
   * Written when the history changes: the measured size counts messages that
   * are no longer sent, so the next run estimates instead.
   */
  CONTEXT_NOT_MEASURED: 0,
} as const;
