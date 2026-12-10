/**
 * What the embedded text is, for models that embed search queries and
 * indexed text differently.
 */
export enum EmbeddingInputType {
  /** A search query compared against indexed passages. */
  QUERY = 'query',
  /** A text segment being indexed, not a whole file. */
  PASSAGE = 'passage',
}
