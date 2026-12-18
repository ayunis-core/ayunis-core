/**
 * Placeholder tokens a text may carry, by namespace: `{{pii:PERSON_NAME_1}}`
 * stands for an anonymized value, `{{speaker:2}}` for the second speaker of a
 * recording. Each namespace has its own strict body, so malformed tokens stay
 * plain text.
 */
export type InlineTokenNamespace = 'pii' | 'speaker';

const TOKEN_BODIES: Record<InlineTokenNamespace, string> = {
  pii: '[A-Z][A-Z0-9_]*_\\d+',
  speaker: '\\d+',
};

const ALL_NAMESPACES = Object.keys(TOKEN_BODIES) as InlineTokenNamespace[];

export type InlineTextPart =
  | { kind: 'text'; text: string }
  | {
      kind: 'token';
      namespace: InlineTokenNamespace;
      /** The full token, braces included. */
      token: string;
      /** What follows the namespace, e.g. `PERSON_NAME_1` or `2`. */
      value: string;
    };

/** A global pattern matching the tokens of the given namespaces. */
export function inlineTokenRegex(
  namespaces: readonly InlineTokenNamespace[] = ALL_NAMESPACES,
): RegExp {
  const alternatives = namespaces
    .map((namespace) => `${namespace}:${TOKEN_BODIES[namespace]}`)
    .join('|');
  return new RegExp(`\\{\\{(?:${alternatives})\\}\\}`, 'g');
}

/** Splits text into plain-text parts and the tokens of the given namespaces. */
export function splitInlineTokens(
  text: string,
  namespaces: readonly InlineTokenNamespace[] = ALL_NAMESPACES,
): InlineTextPart[] {
  const parts: InlineTextPart[] = [];
  let lastIndex = 0;
  for (const match of text.matchAll(inlineTokenRegex(namespaces))) {
    if (match.index > lastIndex) {
      parts.push({ kind: 'text', text: text.slice(lastIndex, match.index) });
    }
    const token = match[0];
    const separator = token.indexOf(':');
    parts.push({
      kind: 'token',
      namespace: token.slice(2, separator) as InlineTokenNamespace,
      token,
      value: token.slice(separator + 1, -2),
    });
    lastIndex = match.index + token.length;
  }
  if (lastIndex < text.length) {
    parts.push({ kind: 'text', text: text.slice(lastIndex) });
  }
  return parts;
}
