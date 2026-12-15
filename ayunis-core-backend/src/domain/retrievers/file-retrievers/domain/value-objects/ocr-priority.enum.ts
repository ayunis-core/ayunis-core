/**
 * Who waits for a document's OCR. `INTERACTIVE`: a user, in a running chat or
 * request. `BACKGROUND`: nobody right now (knowledge bases, skills, synced
 * files, the OParl mirror, crawls). Interactive work is OCR'd first.
 */
export enum OcrPriority {
  INTERACTIVE = 'interactive',
  BACKGROUND = 'background',
}
