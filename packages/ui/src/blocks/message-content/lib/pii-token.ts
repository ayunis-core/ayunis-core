import { inlineTokenRegex, splitInlineTokens } from './inline-token';

/**
 * Matches anonymization placeholder tokens like `{{pii:PERSON_NAME_1}}`.
 * The full match (including braces) is the dictionary key delivered by the
 * backend (`PiiMaskResponseDto.token`).
 */
export const PII_TOKEN_REGEX = inlineTokenRegex(['pii']);

export type PiiTextPart =
  { kind: 'text'; text: string } | { kind: 'token'; token: string };

/** Splits text into plain-text parts and `{{pii:...}}` token parts. */
export function splitPiiTokens(text: string): PiiTextPart[] {
  return splitInlineTokens(text, ['pii']).map((part) =>
    part.kind === 'text' ? part : { kind: 'token', token: part.token },
  );
}

/** True when the text contains at least one `{{pii:...}}` token. */
export function containsPiiToken(text: string): boolean {
  // Reset lastIndex since the shared regex is global.
  PII_TOKEN_REGEX.lastIndex = 0;
  return PII_TOKEN_REGEX.test(text);
}

/**
 * Replaces every `{{pii:...}}` token with its original value from the thread's
 * mask dictionary. Unknown tokens are left as the literal token text. Use this
 * at egress points (clipboard, mailto, file export) where the resolved value is
 * needed, and in fenced code, which must stay plain, copyable code. Other
 * display surfaces should keep rendering tokens via the mask context.
 */
export function resolvePiiTokens(
  text: string,
  masks: ReadonlyMap<string, { value: string }>,
): string {
  return text.replace(
    PII_TOKEN_REGEX,
    (token) => masks.get(token)?.value ?? token,
  );
}
