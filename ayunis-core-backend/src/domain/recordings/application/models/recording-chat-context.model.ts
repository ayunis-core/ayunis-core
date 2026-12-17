/** A generated set of minutes of the recording. */
export interface RecordingChatContextSummary {
  /** As `CitedRecordingSummary` names it. */
  templateName: string;
  /** Markdown with the speakers named. */
  content: string;
}

/** What a chat about a recording is given about it. */
export interface RecordingChatContext {
  name: string;
  uploadedAt: Date;
  /** Every generated set of minutes, in the recording's order. */
  summaries: RecordingChatContextSummary[];
  /** The transcript lines as the summary model reads them; empty until transcribed or when too long. */
  transcriptLines: string[];
  /** The transcript exists but exceeds the token budget, so it is left out. */
  transcriptOmitted: boolean;
  /**
   * The named speakers by their transcript label ("Speaker 1"), which a
   * summary written before they were named may still use. `suggested` while
   * the name is the AI's suggestion that no person has saved.
   */
  namedSpeakers: { label: string; name: string; suggested: boolean }[];
}
