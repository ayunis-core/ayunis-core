import { createHash } from 'node:crypto';

/**
 * Microsoft identifies an installed add-in by its manifest Id. Deriving it
 * from a host-specific namespace and deployment URL keeps it stable across
 * releases, distinct between hosts, and distinct between environments.
 */
export function deploymentAddinId(namespace: string, baseUrl: string): string {
  const hash = createHash('sha256')
    .update(namespace)
    .update(baseUrl)
    .digest()
    .subarray(0, 16);
  hash[6] = (hash[6] & 0x0f) | 0x80;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const hex = hash.toString('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join('-');
}
