/** A piece of a turn's text; `match` numbers the hits across the whole transcript. */
export interface TranscriptTextPart {
  text: string;
  match?: number;
}

export interface TranscriptSearchResult {
  /** One list of parts per turn, in the order of the given texts. */
  parts: TranscriptTextPart[][];
  total: number;
}

function escapeRegExp(term: string): string {
  return term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Splits every text around the case-insensitive hits of the query. */
export function searchTranscript(
  texts: readonly string[],
  query: string,
): TranscriptSearchResult {
  const term = query.trim();
  if (!term) return { parts: texts.map((text) => [{ text }]), total: 0 };
  const pattern = new RegExp(escapeRegExp(term), 'giu');
  let total = 0;
  const parts = texts.map((text) => {
    const turn: TranscriptTextPart[] = [];
    let end = 0;
    for (const hit of text.matchAll(pattern)) {
      if (hit.index > end) turn.push({ text: text.slice(end, hit.index) });
      turn.push({ text: hit[0], match: total++ });
      end = hit.index + hit[0].length;
    }
    if (end < text.length) turn.push({ text: text.slice(end) });
    return turn;
  });
  return { parts, total };
}
