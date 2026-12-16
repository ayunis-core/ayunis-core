import type { ArtifactExpectedVersionMismatchError } from 'src/domain/artifacts/application/artifacts.errors';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';

/**
 * The shared conflict message points to read_document, which does not read
 * JSX artifacts and may not even be loaded alongside the JSX tools.
 */
export function jsxVersionConflictError(
  toolName: string,
  error: ArtifactExpectedVersionMismatchError,
): ToolExecutionFailedError {
  const { expectedVersion, actualVersion } = error.metadata ?? {};
  return new ToolExecutionFailedError({
    toolName,
    message:
      `Version conflict: you expected version ${String(expectedVersion)} but the JSX artifact is at version ${String(actualVersion)}. ` +
      `It has changed since you last saw it. Call read_jsx to get its current code and version, then retry.`,
    exposeToLLM: true,
  });
}

/** Invalid input goes back to the model, so it can correct its call. */
export function validateJsxToolInput<T>(
  tool: { name: string; validateParams(input: Record<string, unknown>): T },
  input: Record<string, unknown>,
): T {
  try {
    return tool.validateParams(input);
  } catch (error) {
    throw new ToolExecutionFailedError({
      toolName: tool.name,
      message: error instanceof Error ? error.message : 'Invalid parameters',
      exposeToLLM: true,
    });
  }
}
