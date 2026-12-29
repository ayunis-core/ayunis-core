import { z } from 'zod';

/**
 * Bump only for changes an older peer cannot ignore. Adding optional fields is
 * not such a change: every object schema strips unknown keys, so both sides
 * accept messages from a newer peer of the same version.
 */
export const ENVIRONMENT_PROTOCOL_VERSION = 1;

export const SUPPORTED_ENVIRONMENT_PROTOCOL_VERSIONS: readonly number[] = [
  ENVIRONMENT_PROTOCOL_VERSION,
];

export function isSupportedProtocolVersion(version: number): boolean {
  return SUPPORTED_ENVIRONMENT_PROTOCOL_VERSIONS.includes(version);
}

export function unsupportedProtocolVersionMessage(version: number): string {
  const supported = SUPPORTED_ENVIRONMENT_PROTOCOL_VERSIONS.join(', ');
  const newest = Math.max(...SUPPORTED_ENVIRONMENT_PROTOCOL_VERSIONS);
  if (version > newest) {
    return (
      `Environment runner protocol version ${version} is newer than this ` +
      `Ayunis instance supports (supported: ${supported}). Update Ayunis or ` +
      `install an environment runner release that speaks protocol version ` +
      `${newest}.`
    );
  }
  return (
    `Environment runner protocol version ${version} is no longer supported ` +
    `by this Ayunis instance (supported: ${supported}). Update the ` +
    `environment runner.`
  );
}

export const protocolVersionSchema = z
  .number()
  .int()
  .positive()
  .refine(isSupportedProtocolVersion, {
    error: (issue) =>
      typeof issue.input === 'number'
        ? unsupportedProtocolVersionMessage(issue.input)
        : 'Invalid protocol version',
  });
