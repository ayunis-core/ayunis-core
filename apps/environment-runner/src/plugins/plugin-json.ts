import { z } from 'zod';

import { checkSchema } from './spec-version';

/**
 * Plugin name rules: 1–64 lowercase letters, digits, "-" and "."; starting
 * and ending alphanumeric; no "--" or "..".
 */
const pluginNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(
    /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/,
    'must use lowercase letters, digits, "-" and ".", and start and end with a letter or digit',
  )
  .refine((name) => !name.includes('--') && !name.includes('..'), {
    error: 'must not contain "--" or ".."',
  });

/** Extension data: namespace → object. Contents are never interpreted. */
export const extensionsSchema = z.record(
  z.string(),
  z.record(z.string(), z.unknown()),
);

/** The closed `plugin.json` schema of Agent Plugins 1.1.0. */
const pluginJsonSchema = z.strictObject({
  $schema: z.string(),
  name: pluginNameSchema,
  version: z.string().optional(),
  displayName: z.string().optional(),
  description: z.string().optional(),
  author: z
    .strictObject({
      name: z.string().optional(),
      email: z.string().optional(),
      url: z.string().optional(),
    })
    .optional(),
  homepage: z.string().optional(),
  repository: z.string().optional(),
  license: z.string().optional(),
  privacyPolicyUrl: z.string().optional(),
  termsOfServiceUrl: z.string().optional(),
  keywords: z.array(z.string()).optional(),
  extensions: extensionsSchema.optional(),
});

const KNOWN_FIELDS = new Set(Object.keys(pluginJsonSchema.shape));

export interface PluginJson {
  readonly name: string;
  /** The Agent Plugins version the plugin targets. */
  readonly specVersion: string;
  /** Unknown top-level fields, which are reported and ignored. */
  readonly unknownFields: readonly string[];
}

/**
 * Validates `plugin.json`. Unknown top-level fields are ignored and returned;
 * any other violation rejects the plugin. Throws with a reason an admin can
 * act on.
 */
export function parsePluginJson(text: string): PluginJson {
  const value = parseJsonObject(text, 'plugin.json');
  const schema = checkSchema(value.$schema, 'plugin');
  if (schema.kind === 'unsupported') throw new Error(schema.reason);
  const unknownFields = Object.keys(value).filter(
    (key) => !KNOWN_FIELDS.has(key),
  );
  const known = Object.fromEntries(
    Object.entries(value).filter(([key]) => KNOWN_FIELDS.has(key)),
  );
  const result = pluginJsonSchema.safeParse(known);
  if (!result.success) {
    throw new Error(`plugin.json is invalid: ${describeIssues(result.error)}`);
  }
  return {
    name: result.data.name,
    specVersion: schema.version,
    unknownFields,
  };
}

/** Parses a JSON document whose top level must be an object. */
export function parseJsonObject(
  text: string,
  file: string,
): Record<string, unknown> {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    throw new Error(
      `${file} is not valid JSON: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${file} must contain a JSON object.`);
  }
  return value as Record<string, unknown>;
}

/** Zod issues as one line: `name: must use …; author.phone: …`. */
export function describeIssues(error: z.ZodError): string {
  return error.issues
    .slice(0, 5)
    .map((issue) => {
      const where = issue.path.map(String).join('.');
      return where === '' ? issue.message : `${where}: ${issue.message}`;
    })
    .join('; ');
}
