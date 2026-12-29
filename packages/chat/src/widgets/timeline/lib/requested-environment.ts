/** The environment a `request_environment` call names. */
export interface RequestedEnvironment {
  readonly name: string;
  readonly idPrefix: string;
}

// The backend's catalog key: the name, then the start of the id in parentheses.
const KEY_PATTERN = /^(.+) \(([0-9a-f]{8})\)$/;

export function requestedEnvironment(
  params: unknown,
): RequestedEnvironment | undefined {
  const key = (params as Record<string, unknown> | undefined)?.name;
  if (typeof key !== 'string') return undefined;
  const match = KEY_PATTERN.exec(key);
  return match ? { name: match[1], idPrefix: match[2] } : undefined;
}
