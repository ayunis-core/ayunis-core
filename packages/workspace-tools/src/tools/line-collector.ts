import type { OutputLimits } from '../limits';
import { utf8Head, utf8Length } from '../limits';

export interface CollectedLines {
  /** Selected lines that fit the limits, without line endings. */
  readonly shown: readonly string[];
  readonly totalLines: number;
  /** Set when a selected line did not fit the output limits. */
  readonly truncated: boolean;
  /** Set when the first selected line alone exceeds the byte limit. */
  readonly longFirstLine?: { readonly head: string; readonly bytes: number };
}

/**
 * Selects a line range from text fed in pieces. Memory stays bounded by the
 * output limits: lines outside the range or past the limits are only counted.
 */
export class LineCollector {
  private line = 0;
  private lineHasText = false;
  private pieces: string[] = [];
  private lineBytes = 0;
  /** False once a piece of the current line was dropped for its length. */
  private piecesComplete = true;
  private readonly shown: string[] = [];
  private shownBytes = 0;
  private truncated = false;
  private longFirstLine: CollectedLines['longFirstLine'];

  constructor(
    private readonly startLine: number,
    private readonly limit: number | undefined,
    private readonly limits: OutputLimits,
  ) {}

  push(text: string): void {
    let position = 0;
    for (;;) {
      const newline = text.indexOf('\n', position);
      const end = newline === -1 ? text.length : newline;
      if (end > position) this.appendToLine(text, position, end);
      if (newline === -1) return;
      this.finishLine();
      position = newline + 1;
    }
  }

  finish(): CollectedLines {
    if (this.lineHasText) this.finishLine();
    return {
      shown: this.shown,
      totalLines: this.line,
      truncated: this.truncated,
      longFirstLine: this.longFirstLine,
    };
  }

  private get collecting(): boolean {
    const inRange =
      this.line >= this.startLine &&
      (this.limit === undefined || this.line < this.startLine + this.limit);
    return inRange && !this.truncated;
  }

  private appendToLine(text: string, start: number, end: number): void {
    this.lineHasText = true;
    if (!this.collecting) return;
    const piece = text.slice(start, end);
    // Past the byte limit the line is never shown in full; keep only enough
    // of it to show its beginning.
    if (this.lineBytes <= this.limits.maxBytes) this.pieces.push(piece);
    else this.piecesComplete = false;
    this.lineBytes += utf8Length(piece);
  }

  private finishLine(): void {
    if (this.collecting) this.storeLine();
    this.line++;
    this.lineHasText = false;
    this.pieces = [];
    this.lineBytes = 0;
    this.piecesComplete = true;
  }

  private storeLine(): void {
    const raw = this.pieces.join('');
    const text = raw.endsWith('\r') ? raw.slice(0, -1) : raw;
    if (this.shown.length >= this.limits.maxLines) {
      this.truncated = true;
      return;
    }
    const separator = this.shown.length > 0 ? 1 : 0;
    const bytes = this.piecesComplete ? utf8Length(text) : this.lineBytes;
    if (this.shownBytes + separator + bytes > this.limits.maxBytes) {
      if (this.shown.length === 0) {
        this.longFirstLine = {
          head: utf8Head(text, this.limits.maxBytes),
          bytes,
        };
      }
      this.truncated = true;
      return;
    }
    this.shown.push(text);
    this.shownBytes += separator + bytes;
  }
}
