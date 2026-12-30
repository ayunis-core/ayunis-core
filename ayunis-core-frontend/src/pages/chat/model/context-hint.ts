export interface ChatContextSummary {
  /** Absent for a chat outside a workspace. */
  readonly workspaceName?: string;
  readonly skills: number;
  readonly knowledgeBases: number;
}

/** The summary before the chat's first message and the action that opens it. */
export interface ChatContextHint {
  /** `null` while the context is unknown; nothing is shown then. */
  readonly summary: ChatContextSummary | null;
  readonly open: () => void;
}
