import type { IntegrationConfigSchema } from 'src/domain/mcp/domain/value-objects/integration-config-schema';

/**
 * Why the submitted static OAuth client does not fit the schema, or `null` if
 * it does: only static registration takes a client, and it can't do without.
 */
export function oauthClientViolation(
  schema: IntegrationConfigSchema,
  client: { clientId: string } | undefined,
): string | null {
  if (schema.oauth?.clientRegistration === 'static') {
    return client?.clientId.trim()
      ? null
      : 'Static OAuth client information is required.';
  }
  if (!client) return null;
  return schema.oauth
    ? 'Static client credentials are not accepted in automatic mode.'
    : 'OAuth is not enabled.';
}
