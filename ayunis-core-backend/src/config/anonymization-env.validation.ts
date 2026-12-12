/**
 * With the ayunis provider every anonymization goes to ayunis-inference, so a
 * missing service URL or token would only surface as failed messages at
 * runtime.
 */
export function validateAnonymizationProviderRules(
  env: Record<string, unknown>,
): string[] {
  if (env.ANONYMIZATION_PROVIDER !== 'ayunis') {
    return [];
  }
  const messages: string[] = [];
  if (!isHttpUrl(env.AYUNIS_INFERENCE_BASE_URL)) {
    messages.push(
      'AYUNIS_INFERENCE_BASE_URL must be an http(s) URL of ayunis-inference ' +
        'when ANONYMIZATION_PROVIDER is "ayunis"',
    );
  }
  if (env.AYUNIS_INFERENCE_AUTH_TOKEN === undefined) {
    messages.push(
      'AYUNIS_INFERENCE_AUTH_TOKEN is required when ' +
        'ANONYMIZATION_PROVIDER is "ayunis"',
    );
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
