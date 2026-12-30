import {
  type ConfigField,
  isSystemFixedField,
} from 'src/domain/mcp/domain/value-objects/integration-config-schema';
import { SECRET_MASK } from 'src/domain/mcp/domain/value-objects/secret-mask.constant';

export interface MergedConfigValues {
  values: Record<string, string>;
  /** Secrets that are still plaintext; every other secret is already encrypted. */
  plaintextSecretKeys: string[];
}

/** Values fixed by the schema replace whatever was provided. */
export function mergeFixedValues(
  provided: Record<string, string>,
  fields: ConfigField[],
): Record<string, string> {
  const merged = { ...provided };
  for (const field of fields) {
    if (isSystemFixedField(field)) merged[field.key] = field.value as string;
  }
  return merged;
}

/**
 * Organization values: a fixed value wins over a provided one, a provided one
 * over the stored one. An empty secret means "unchanged" and keeps the stored
 * secret, unlike in `mergeUserConfigValues`.
 */
export function mergeOrgConfigValues(
  stored: Record<string, string>,
  provided: Record<string, string>,
  fields: ConfigField[],
): MergedConfigValues {
  const merged: MergedConfigValues = { values: {}, plaintextSecretKeys: [] };
  for (const field of fields) {
    const { key } = field;
    const isSecret = field.type === 'secret';
    if (isSystemFixedField(field)) {
      setNewValue(merged, field, field.value as string);
    } else if (isSecret ? provided[key] : key in provided) {
      setNewValue(merged, field, provided[key]);
    } else if (key in stored) {
      merged.values[key] = stored[key];
    }
  }
  return merged;
}

/**
 * A user's own values: a provided value wins over the stored one. An empty
 * value, also of a secret, clears the stored one; only the mask or omitting the
 * field keeps it, unlike in `mergeOrgConfigValues`.
 */
export function mergeUserConfigValues(
  stored: Record<string, string | undefined>,
  provided: Record<string, string | undefined>,
  fields: ConfigField[],
): MergedConfigValues {
  const merged: MergedConfigValues = { values: {}, plaintextSecretKeys: [] };
  for (const field of fields) {
    const newValue = provided[field.key];
    const storedValue = stored[field.key];
    if (newValue !== undefined && newValue !== SECRET_MASK) {
      if (newValue.trim()) setNewValue(merged, field, newValue);
      else merged.values[field.key] = '';
    } else if (storedValue !== undefined) {
      merged.values[field.key] = storedValue;
    }
  }
  return merged;
}

function setNewValue(
  merged: MergedConfigValues,
  field: ConfigField,
  value: string,
): void {
  merged.values[field.key] = value;
  if (field.type === 'secret') merged.plaintextSecretKeys.push(field.key);
}
