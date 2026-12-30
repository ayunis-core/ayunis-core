import type { OutputLimits } from '../limits';
import { formatSize, utf8Length, utf8Tail } from '../limits';
import type { OutputSink, OutputStore, StoredOutput } from '../operations';

export interface RenderedOutput {
  /** The shown output; the tail when truncated. */
  readonly content: string;
  /** Explains a truncation and where the full output is, if anywhere. */
  readonly note?: string;
}

/**
 * Collects streamed command output with bounded memory: it decodes UTF-8
 * across chunk boundaries, keeps only a tail large enough for the output
 * limits, and hands the raw stream to the output store once the output no
 * longer fits.
 */
export class CommandOutput {
  private readonly decoder = new TextDecoder('utf-8');
  private readonly retainChars: number;
  private tail = '';
  private clipped = false;
  private rawBytes = 0;
  private decodedBytes = 0;
  private completedLines = 0;
  private openLine = false;
  private pending: Uint8Array[] = [];
  private sink: OutputSink | undefined;
  private finished = false;

  constructor(
    private readonly limits: OutputLimits,
    private readonly store: OutputStore | undefined,
  ) {
    this.retainChars = limits.maxBytes * 2;
  }

  get bytes(): number {
    return this.rawBytes;
  }

  append(chunk: Uint8Array): void {
    if (this.finished || chunk.length === 0) return;
    this.rawBytes += chunk.length;
    this.appendText(this.decoder.decode(chunk, { stream: true }));
    this.keepForStore(chunk);
  }

  /** Stops accepting output and closes the stored copy, if any. */
  async finish(): Promise<RenderedOutput> {
    this.finished = true;
    this.appendText(this.decoder.decode());
    if (this.exceedsLimits()) this.openSink();
    const stored = await this.sink?.close();
    this.pending = [];
    if (!this.exceedsLimits()) return { content: this.tail };
    return this.renderTail(stored);
  }

  private get totalLines(): number {
    return this.completedLines + (this.openLine ? 1 : 0);
  }

  private exceedsLimits(): boolean {
    return (
      this.decodedBytes > this.limits.maxBytes ||
      this.totalLines > this.limits.maxLines
    );
  }

  private appendText(text: string): void {
    if (text.length === 0) return;
    this.decodedBytes += utf8Length(text);
    for (
      let index = text.indexOf('\n');
      index !== -1;
      index = text.indexOf('\n', index + 1)
    ) {
      this.completedLines++;
    }
    this.openLine = !text.endsWith('\n');
    this.tail += text;
    if (this.tail.length > this.retainChars * 2) this.trimTail();
  }

  private trimTail(): void {
    let start = this.tail.length - this.retainChars;
    const code = this.tail.charCodeAt(start);
    if (code >= 0xdc00 && code <= 0xdfff) start++;
    this.tail = this.tail.slice(start);
    this.clipped = true;
  }

  private keepForStore(chunk: Uint8Array): void {
    if (this.store === undefined) return;
    if (this.sink !== undefined) {
      this.sink.write(chunk);
      return;
    }
    this.pending.push(chunk);
    if (this.exceedsLimits()) this.openSink();
  }

  private openSink(): void {
    if (this.store === undefined || this.sink !== undefined) return;
    this.sink = this.store.create();
    for (const chunk of this.pending) this.sink.write(chunk);
    this.pending = [];
  }

  private renderTail(stored: StoredOutput | undefined): RenderedOutput {
    const lines = this.retainedLines();
    const kept: string[] = [];
    let bytes = 0;
    let partial = false;
    for (let i = lines.length - 1; i >= 0; i--) {
      if (kept.length >= this.limits.maxLines) break;
      const lineBytes = utf8Length(lines[i]) + (kept.length > 0 ? 1 : 0);
      if (bytes + lineBytes > this.limits.maxBytes) {
        if (kept.length === 0) {
          kept.push(utf8Tail(lines[i], this.limits.maxBytes));
          partial = true;
        }
        break;
      }
      kept.unshift(lines[i]);
      bytes += lineBytes;
    }
    const content = kept.join('\n');
    const first = this.totalLines - kept.length + 1;
    const shown = partial
      ? `the last ${formatSize(utf8Length(content))} of line ${first}, which is longer than the ${formatSize(this.limits.maxBytes)} limit`
      : `lines ${first}-${this.totalLines} of ${this.totalLines}`;
    return {
      content,
      note: `[Output truncated: showing ${shown}.${storedNote(stored)}]`,
    };
  }

  /** The retained tail as lines; a line cut by trimming is dropped. */
  private retainedLines(): string[] {
    let text = this.tail;
    if (this.clipped) {
      const newline = text.indexOf('\n');
      if (newline !== -1 && newline < text.length - 1) {
        text = text.slice(newline + 1);
      }
    }
    const lines = text.split('\n');
    if (text.endsWith('\n')) lines.pop();
    return lines;
  }
}

function storedNote(stored: StoredOutput | undefined): string {
  if (stored === undefined) return '';
  if (stored.kind === 'failed') {
    return ` The full output could not be saved: ${stored.message}.`;
  }
  const capped =
    stored.cappedAtBytes === undefined
      ? ''
      : ` (only its first ${formatSize(stored.cappedAtBytes)})`;
  return ` Full output${capped}: ${stored.path}. Read it with the read tool and offset/limit.`;
}
