const HEADING_MARKER = /^#{1,6}(?=\s|$)/;
const CODE_FENCE = /^(```|~~~)/;

/**
 * A short description from the environment's `AGENTS.md`: its first
 * paragraph, or its first heading when it has no paragraph, shortened to
 * `maxLength`.
 */
export function descriptionFromInstructions(
  instructions: string | null,
  maxLength: number,
): string | null {
  if (!instructions) return null;
  const lines = instructions.split(/\r?\n/).map((line) => line.trim());
  const text = firstParagraph(lines) ?? firstHeading(lines);
  return text ? shorten(text, maxLength) : null;
}

function firstParagraph(lines: string[]): string | null {
  const paragraph: string[] = [];
  let inCodeBlock = false;
  for (const line of lines) {
    if (CODE_FENCE.test(line)) {
      inCodeBlock = !inCodeBlock;
      if (paragraph.length > 0) break;
      continue;
    }
    if (inCodeBlock) continue;
    const ends = line === '' || headingText(line) !== null;
    if (ends && paragraph.length > 0) break;
    if (!ends) paragraph.push(line);
  }
  return paragraph.length > 0 ? paragraph.join(' ') : null;
}

function firstHeading(lines: string[]): string | null {
  for (const line of lines) {
    const title = headingText(line);
    if (title) return title;
  }
  return null;
}

function headingText(line: string): string | null {
  const marker = HEADING_MARKER.exec(line)?.[0];
  return marker === undefined ? null : line.slice(marker.length).trim();
}

function shorten(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength - 1).trimEnd()}…`;
}
