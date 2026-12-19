import type { DeckContent } from 'src/domain/artifacts/domain/value-objects/deck-content';
import { MAX_ANONYMOUS_TOOL_RESULT_LENGTH } from 'src/common/util/tool-result-limits';

const TITLE_PROP = /\btitle=\{?\s*(["'`])([^"'`]*)\1/;
const HEADING_OPEN = /<h([1-3])[^>]*>/;
const MAX_HEADING_LENGTH = 120;

/** Room for the outline and the other fields of the result. */
const CODE_BUDGET = MAX_ANONYMOUS_TOOL_RESULT_LENGTH - 6_000;

function firstHeadingText(code: string): string | null {
  const open = HEADING_OPEN.exec(code);
  if (!open) return null;
  const start = open.index + open[0].length;
  const end = code.indexOf(`</h${open[1]}>`, start);
  return end === -1 ? null : code.slice(start, end);
}

/** Drops tags and JSX expressions, keeping the text between them. */
function withoutMarkup(source: string): string {
  const closing: Record<string, string> = { '<': '>', '{': '}' };
  let text = '';
  let until: string | null = null;
  for (const char of source) {
    if (until !== null) {
      if (char === until) until = null;
    } else if (char in closing) {
      until = closing[char];
      text += ' ';
    } else {
      text += char;
    }
  }
  return text;
}

/**
 * The slide's first heading: the `title` of a layout such as ContentSlide,
 * or else the text of its first h1 to h3. Null when it has neither.
 */
export function slideHeading(code: string): string | null {
  const raw = TITLE_PROP.exec(code)?.[2] ?? firstHeadingText(code);
  if (raw === null) return null;
  const text = withoutMarkup(raw).replace(/\s+/g, ' ').trim();
  if (!text) return null;
  return text.length > MAX_HEADING_LENGTH
    ? `${text.slice(0, MAX_HEADING_LENGTH)}…`
    : text;
}

interface DeckReadResult {
  artifactId: string;
  title: string;
  version: number;
  outline: { position: number; id: string; heading: string | null }[];
  slides: { position: number; id: string; code: string }[];
  unknownSlideIds?: string[];
  omittedSlideIds?: string[];
  hint?: string;
}

/**
 * The outline of every slide plus the code of the requested slides, in deck
 * order, as long as they fit into one tool result; the others are named as
 * omitted so the model can read them with another call.
 */
export function buildDeckReadResult(params: {
  artifactId: string;
  title: string;
  version: number;
  deck: DeckContent;
  slideIds: readonly string[];
}): DeckReadResult {
  const { deck } = params;
  const requested = new Set(params.slideIds);
  const result: DeckReadResult = {
    artifactId: params.artifactId,
    title: params.title,
    version: params.version,
    outline: deck.slides.map((slide, index) => ({
      position: index + 1,
      id: slide.id,
      heading: slideHeading(slide.code),
    })),
    slides: [],
  };
  const omitted: string[] = [];
  let used = 0;
  deck.slides.forEach((slide, index) => {
    if (!requested.has(slide.id)) return;
    const size = JSON.stringify(slide.code).length;
    if (used + size > CODE_BUDGET) {
      omitted.push(slide.id);
      return;
    }
    used += size;
    result.slides.push({ position: index + 1, id: slide.id, code: slide.code });
  });
  const known = new Set(deck.slideIds);
  const unknown = params.slideIds.filter((id) => !known.has(id));
  if (unknown.length > 0) result.unknownSlideIds = unknown;
  if (omitted.length > 0) {
    result.omittedSlideIds = omitted;
    result.hint = `Not all requested slides fit into one result. Call read_deck again with slide_ids ${JSON.stringify(omitted)}.`;
  }
  return result;
}
