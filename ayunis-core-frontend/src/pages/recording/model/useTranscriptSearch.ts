import { useMemo, useState } from 'react';
import { searchTranscript } from '@/pages/recording/lib/transcript-search';

/** The transcript search: its term, the hits and the hit the user is on. */
export function useTranscriptSearch(texts: readonly string[]) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const result = useMemo(() => searchTranscript(texts, query), [texts, query]);

  const step = (offset: number) => {
    if (result.total === 0) return;
    setActive((index) => (index + offset + result.total) % result.total);
  };

  return {
    query,
    setQuery: (value: string) => {
      setQuery(value);
      setActive(0);
    },
    parts: result.parts,
    total: result.total,
    active: result.total === 0 ? null : Math.min(active, result.total - 1),
    next: () => step(1),
    previous: () => step(-1),
  };
}
