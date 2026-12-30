import { ToolFailure } from '../tool-failure';

export interface TextEdit {
  readonly oldText: string;
  readonly newText: string;
}

interface Match {
  readonly editIndex: number;
  readonly start: number;
  readonly end: number;
  readonly newText: string;
}

export interface EditedText {
  /** The new file content, with BOM and line endings preserved. */
  readonly content: string;
  /** Old and new content without BOM and with LF line endings, for the diff. */
  readonly before: string;
  readonly after: string;
}

const BOM = '\uFEFF';

/**
 * Applies exact replacements, all matched against the same original text.
 * Matching ignores only the difference between CRLF and LF; replacement text
 * takes the line ending of the line it lands on, and untouched text keeps
 * its bytes.
 */
export function applyEdits(
  original: string,
  edits: readonly TextEdit[],
): EditedText {
  const hasBom = original.startsWith(BOM);
  const body = hasBom ? original.slice(BOM.length) : original;
  const normalized = toLf(body);
  const matches = edits
    .map((edit, editIndex) => findMatch(normalized, edit, editIndex))
    .sort((a, b) => a.start - b.start);
  assertNoOverlap(matches);
  const after = replace(
    normalized,
    matches,
    (offset) => offset,
    () => '\n',
  );
  if (after === normalized) {
    throw new ToolFailure(
      'edit_no_change',
      'The edits do not change the file: every newText equals its oldText.',
    );
  }
  const toOriginal = originalOffsetMapper(body);
  const content = replace(body, matches, toOriginal, (start) =>
    lineEndingAt(body, start),
  );
  return {
    content: (hasBom ? BOM : '') + content,
    before: normalized,
    after,
  };
}

function toLf(text: string): string {
  return text.replaceAll('\r\n', '\n');
}

function findMatch(text: string, edit: TextEdit, editIndex: number): Match {
  const needle = toLf(edit.oldText);
  const start = text.indexOf(needle);
  if (start === -1) {
    throw new ToolFailure(
      'edit_no_match',
      `edits[${editIndex}].oldText was not found in the file. It must match the file exactly, including whitespace and indentation.`,
    );
  }
  if (text.indexOf(needle, start + 1) !== -1) {
    throw new ToolFailure(
      'edit_ambiguous',
      `edits[${editIndex}].oldText occurs more than once in the file. Add surrounding lines to make it unique.`,
    );
  }
  return {
    editIndex,
    start,
    end: start + needle.length,
    newText: toLf(edit.newText),
  };
}

function assertNoOverlap(sorted: readonly Match[]): void {
  for (let i = 1; i < sorted.length; i++) {
    const previous = sorted[i - 1];
    const current = sorted[i];
    if (current.start < previous.end) {
      const [a, b] = [previous.editIndex, current.editIndex].sort(
        (x, y) => x - y,
      );
      throw new ToolFailure(
        'edit_overlap',
        `edits[${a}] and edits[${b}] overlap. Merge them into one edit.`,
      );
    }
  }
}

function replace(
  text: string,
  sorted: readonly Match[],
  toOffset: (normalizedOffset: number) => number,
  lineEnding: (start: number) => string,
): string {
  const parts: string[] = [];
  let position = 0;
  for (const match of sorted) {
    const start = toOffset(match.start);
    parts.push(text.slice(position, start));
    const ending = lineEnding(start);
    parts.push(
      ending === '\n' ? match.newText : match.newText.replaceAll('\n', ending),
    );
    position = toOffset(match.end);
  }
  parts.push(text.slice(position));
  return parts.join('');
}

/**
 * Maps an offset in the LF-normalized text to the original. Only CRLF
 * changes length: an offset moves by the number of CRLFs before it, and an
 * offset right after a normalized LF lands after the whole CRLF.
 */
function originalOffsetMapper(original: string): (offset: number) => number {
  const crlfLineFeeds: number[] = [];
  for (
    let index = original.indexOf('\r\n');
    index !== -1;
    index = original.indexOf('\r\n', index + 2)
  ) {
    crlfLineFeeds.push(index - crlfLineFeeds.length);
  }
  return (offset) => offset + countBelow(crlfLineFeeds, offset);
}

function countBelow(sorted: readonly number[], value: number): number {
  let low = 0;
  let high = sorted.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (sorted[middle] < value) low = middle + 1;
    else high = middle;
  }
  return low;
}

/** The line ending of the line containing `offset`, or of the line before for a last line without one. */
function lineEndingAt(text: string, offset: number): string {
  let lineFeed = text.indexOf('\n', offset);
  if (lineFeed === -1) lineFeed = text.lastIndexOf('\n', offset);
  if (lineFeed === -1) return '\n';
  return text[lineFeed - 1] === '\r' ? '\r\n' : '\n';
}
