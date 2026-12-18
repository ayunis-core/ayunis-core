import type { UUID } from 'crypto';

export function documentToolResult(
  action: 'created' | 'updated',
  artifactId: UUID,
  version: number | undefined,
  asProposal: boolean,
): string {
  if (!asProposal) {
    return `Document ${action} successfully. Artifact ID: ${artifactId}, version: ${version}`;
  }
  if (version === undefined) {
    throw new Error('The document proposal has no stored version');
  }
  return JSON.stringify({ artifactId, version });
}
