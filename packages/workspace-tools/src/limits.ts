export interface OutputLimits {
  /** Lines of file or command output the model sees in one result. */
  readonly maxLines: number;
  /** UTF-8 bytes of file or command output the model sees in one result. */
  readonly maxBytes: number;
}

export const DEFAULT_OUTPUT_LIMITS: OutputLimits = {
  maxLines: 2000,
  maxBytes: 50 * 1024,
};

/**
 * `MAX_TOOL_RESULT_LENGTH` of `@ayunis/agent-runtime`: the runtime cuts
 * longer results without regard to their continuation notes.
 */
export const DEFAULT_MAX_RESULT_LENGTH = 200_000;

/**
 * Room kept free for the notes the tools append (continuation offsets,
 * exit status, stored-output path), so they are never what gets cut.
 */
const NOTE_RESERVE = 4_000;

const CLAMP_NOTE = '\n\n[Result truncated to fit the tool result limit.]';

export function validateLimits(
  limits: OutputLimits,
  maxResultLength: number,
): void {
  for (const [name, value] of Object.entries({ ...limits, maxResultLength })) {
    if (!Number.isInteger(value) || value <= 0) {
      throw new Error(`${name} must be a positive integer, got ${value}.`);
    }
  }
  // A UTF-8 byte is at most one UTF-16 code unit, so maxBytes also bounds
  // the JavaScript length of the shown output.
  if (limits.maxBytes + NOTE_RESERVE > maxResultLength) {
    throw new Error(
      `maxBytes (${limits.maxBytes}) must leave ${NOTE_RESERVE} characters of maxResultLength (${maxResultLength}) for notes.`,
    );
  }
}

/** Last resort; the tools stay within the limit on their own. */
export function clampResult(text: string, maxResultLength: number): string {
  if (text.length <= maxResultLength) return text;
  const end = maxResultLength - CLAMP_NOTE.length;
  const cut = isHighSurrogate(text.charCodeAt(end - 1)) ? end - 1 : end;
  return text.slice(0, cut) + CLAMP_NOTE;
}

function isHighSurrogate(code: number): boolean {
  return code >= 0xd800 && code <= 0xdbff;
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function utf8Length(text: string): number {
  return Buffer.byteLength(text, 'utf-8');
}

/** The longest prefix of `text` within `maxBytes`, without splitting a character. */
export function utf8Head(text: string, maxBytes: number): string {
  const bytes = Buffer.from(text, 'utf-8');
  if (bytes.length <= maxBytes) return text;
  let end = maxBytes;
  while (end > 0 && isContinuationByte(bytes[end])) end--;
  return bytes.subarray(0, end).toString('utf-8');
}

/** The longest suffix of `text` within `maxBytes`, without splitting a character. */
export function utf8Tail(text: string, maxBytes: number): string {
  const bytes = Buffer.from(text, 'utf-8');
  if (bytes.length <= maxBytes) return text;
  let start = bytes.length - maxBytes;
  while (start < bytes.length && isContinuationByte(bytes[start])) start++;
  return bytes.subarray(start).toString('utf-8');
}

function isContinuationByte(byte: number | undefined): boolean {
  return byte !== undefined && (byte & 0xc0) === 0x80;
}
