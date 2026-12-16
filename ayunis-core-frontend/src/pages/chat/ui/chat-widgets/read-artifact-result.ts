interface ReadArtifactResult {
  artifactId: string;
  title: string;
}

export function parseReadArtifactResult(
  result?: string,
): ReadArtifactResult | null {
  if (!result) return null;
  try {
    const parsed: unknown = JSON.parse(result);
    if (!parsed || typeof parsed !== 'object') return null;
    const { artifactId, title } = parsed as Record<string, unknown>;
    return typeof artifactId === 'string' && typeof title === 'string'
      ? { artifactId, title }
      : null;
  } catch {
    return null;
  }
}
