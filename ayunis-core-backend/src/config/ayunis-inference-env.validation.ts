const SWITCHES = ['ANONYMIZATION_PROVIDER', 'OCR_PROVIDER'] as const;

/**
 * A provider switch set to ayunis sends all of its work to ayunis-inference,
 * so a missing service URL or token would only surface as failed messages or
 * documents at runtime.
 */
export function validateAyunisInferenceRules(
  env: Record<string, unknown>,
): string[] {
  const switches = SWITCHES.filter((name) => env[name] === 'ayunis');
  if (switches.length === 0) {
    return [];
  }
  const when = switches.map((name) => `${name} is "ayunis"`).join(' or ');
  const messages: string[] = [];
  if (!isHttpUrl(env.AYUNIS_INFERENCE_BASE_URL)) {
    messages.push(
      `AYUNIS_INFERENCE_BASE_URL must be an http(s) URL of ayunis-inference when ${when}`,
    );
  }
  if (env.AYUNIS_INFERENCE_AUTH_TOKEN === undefined) {
    messages.push(`AYUNIS_INFERENCE_AUTH_TOKEN is required when ${when}`);
  }
  return messages;
}

function isHttpUrl(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  try {
    const { protocol } = new URL(value);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}
