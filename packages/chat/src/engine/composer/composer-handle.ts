/** What the scope asks of the composer that shows its draft. */
export interface ComposerHandle {
  readonly setMessage: (message: string) => void;
  readonly sendMessage: (message: string) => void;
  /** Puts a message that failed back; false when it doesn't fit anymore. */
  readonly restoreFailedSubmission: (text: string, files: File[]) => boolean;
}
