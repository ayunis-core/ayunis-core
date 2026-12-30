import type { SchemaConfiguredMcpIntegration } from 'src/domain/mcp/domain/integrations/schema-configured-mcp-integration.entity';
import { McpValidationFailedError } from 'src/domain/mcp/domain/mcp.errors';
import {
  type IntegrationConfigSchema,
  normalizeScopes,
} from 'src/domain/mcp/domain/value-objects/integration-config-schema';

/**
 * The authentication method stays, and so do the type and scope of every field
 * that is kept: values already stored for it depend on them.
 */
export function assertCompatibleSchemaChange(
  integration: SchemaConfiguredMcpIntegration,
  next: IntegrationConfigSchema,
): void {
  const current = integration.configSchema;
  if (authenticationMethod(current) !== authenticationMethod(next)) {
    throw new McpValidationFailedError(
      integration.id,
      integration.name,
      'Changing the authentication method is not supported.',
    );
  }
  const nextFields = new Map(scopeAndTypeByKey(next));
  const changesField = scopeAndTypeByKey(current).some(
    ([key, scopeAndType]) =>
      nextFields.has(key) && nextFields.get(key) !== scopeAndType,
  );
  if (changesField) {
    throw new McpValidationFailedError(
      integration.id,
      integration.name,
      'Changing the scope or value type of an existing configuration field is not supported.',
    );
  }
}

/**
 * The fields whose saved values every user loses: removed fields and, when the
 * server URL changes, all secrets. Those were entered for the previous server
 * and must not be sent to whatever host the URL now points at.
 */
export function clearedUserFieldKeys(
  current: IntegrationConfigSchema,
  next: Pick<IntegrationConfigSchema, 'userFields'> | undefined,
  serverUrlChanged: boolean,
): string[] {
  const keptKeys = new Set(
    (next ?? current).userFields.map((field) => field.key),
  );
  return current.userFields
    .filter(
      (field) =>
        (serverUrlChanged && field.type === 'secret') ||
        !keptKeys.has(field.key),
    )
    .map((field) => field.key);
}

function authenticationMethod(schema: IntegrationConfigSchema): string {
  return JSON.stringify([
    schema.authType,
    schema.oauth && [
      schema.oauth.clientRegistration,
      normalizeScopes(schema.oauth.scopes),
    ],
  ]);
}

function scopeAndTypeByKey(
  schema: IntegrationConfigSchema,
): [string, string][] {
  return [
    ...schema.orgFields.map((field): [string, string] => [
      field.key,
      `organization ${field.type}`,
    ]),
    ...schema.userFields.map((field): [string, string] => [
      field.key,
      `user ${field.type}`,
    ]),
  ];
}
