/** What a chat about a recording is given about it. */
export interface RecordingChatContext {
  name: string;
  uploadedAt: Date;
  /** The generated summary in Markdown; null while none is generated. */
  summary: string | null;
  /** The transcript lines as the summary model reads them; empty until transcribed or when too long. */
  transcriptLines: string[];
  /** The transcript exists but exceeds the token budget, so it is left out. */
  transcriptOmitted: boolean;
  /**
   * The named speakers by their transcript label ("Speaker 1"), which a
   * summary written before they were named may still use.
   */
  namedSpeakers: { label: string; name: string }[];
}
