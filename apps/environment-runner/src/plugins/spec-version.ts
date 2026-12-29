/** Agent Plugins versions this runner implements. */
const SUPPORTED_VERSIONS: readonly string[] = ['1.1.0'];

const SCHEMA_ID =
  /^https:\/\/agent-plugins\.org\/schemas\/([^/]+)\/(plugin|mcp|hooks)\.schema\.json$/;

export type PluginDocument = 'plugin' | 'mcp' | 'hooks';

export type SchemaCheck =
  | { readonly kind: 'supported'; readonly version: string }
  | { readonly kind: 'unsupported'; readonly reason: string };

/**
 * Selects the validation rules from a document's `$schema`. Schemas are never
 * retrieved; only canonical identifiers of supported versions are accepted.
 */
export function checkSchema(
  value: unknown,
  document: PluginDocument,
): SchemaCheck {
  const file = `${document}.json`;
  if (typeof value !== 'string') {
    return {
      kind: 'unsupported',
      reason: `${file} must have a "$schema" naming the Agent Plugins version, for example "${schemaId(SUPPORTED_VERSIONS[0], document)}".`,
    };
  }
  const match = SCHEMA_ID.exec(value);
  if (match?.[2] !== document) {
    return {
      kind: 'unsupported',
      reason: `"$schema" in ${file} is not an Agent Plugins ${document} schema identifier: ${value.slice(0, 200)}`,
    };
  }
  if (!SUPPORTED_VERSIONS.includes(match[1])) {
    return {
      kind: 'unsupported',
      reason: `${file} targets Agent Plugins ${match[1].slice(0, 50)}; the environment runner supports ${SUPPORTED_VERSIONS.join(', ')}.`,
    };
  }
  return { kind: 'supported', version: match[1] };
}

function schemaId(version: string, document: PluginDocument): string {
  return `https://agent-plugins.org/schemas/${version}/${document}.schema.json`;
}
