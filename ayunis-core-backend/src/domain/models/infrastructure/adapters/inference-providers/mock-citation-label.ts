// Keeps PII tokens like a model that copies placeholders verbatim.
const LABEL_BREAKERS = /\{\{pii:[A-Z][A-Z0-9_]*_\d+\}\}|[|{}\r\n]/g;

export function mockCitationLabel(value: string, fallback: string): string {
  const label = value
    .replace(LABEL_BREAKERS, (match) => (match.length > 1 ? match : ' '))
    .trim();
  return label || fallback;
}
