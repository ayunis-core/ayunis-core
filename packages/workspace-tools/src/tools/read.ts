import type { WorkspaceToolContext, WorkspaceToolResult } from '../contracts';
import { ToolInput } from '../input';
import type { OutputLimits } from '../limits';
import { formatSize } from '../limits';
import { ABORTED_RESULT, failure, success, ToolFailure } from '../tool-failure';
import type { CollectedLines } from './line-collector';
import { LineCollector } from './line-collector';
import type { ToolEnvironment } from './tool-environment';

const BINARY_SNIFF_BYTES = 8192;

export const readInputSchema = {
  type: 'object',
  properties: {
    path: {
      type: 'string',
      description:
        'Path to the file to read, relative to the working directory or absolute',
    },
    offset: {
      type: 'integer',
      minimum: 1,
      description: 'Line number to start reading from (1-indexed)',
    },
    limit: {
      type: 'integer',
      minimum: 1,
      description: 'Maximum number of lines to read',
    },
  },
  required: ['path'],
  additionalProperties: false,
} as const;

export function readDescription(
  limits: OutputLimits,
  readOnlyDirectories: readonly string[],
): string {
  const where =
    readOnlyDirectories.length === 0
      ? 'Files must be inside the working directory.'
      : `Files must be inside the working directory or one of these read-only directories: ${readOnlyDirectories.join(', ')}.`;
  return [
    'Read the contents of a text file.',
    `Output is truncated to ${limits.maxLines} lines or ${formatSize(limits.maxBytes)} (whichever is hit first).`,
    'Use offset/limit for large files. When you need the full file, continue with offset until complete.',
    where,
  ].join(' ');
}

interface ReadRequest {
  readonly path: string;
  readonly offset: number;
  readonly limit?: number;
}

export function createReadHandler(env: ToolEnvironment) {
  return async (
    input: unknown,
    { signal }: WorkspaceToolContext,
  ): Promise<WorkspaceToolResult> => {
    const request = parseReadInput(input);
    const resolved = await env.resolver.resolve(request.path, 'read');
    if (!resolved.exists) {
      return failure('not_found', `File not found: ${request.path}`);
    }
    const stat = await env.fs.stat(resolved.canonical);
    if (stat.kind !== 'file') {
      return failure(
        'not_a_file',
        `${request.path} is a ${stat.kind === 'directory' ? 'directory' : 'special file'}, not a file.`,
      );
    }
    const collected = await collectLines(
      env,
      resolved.canonical,
      request,
      signal,
    );
    if (collected === undefined) return ABORTED_RESULT;
    return formatRead(request, collected, env.limits);
  };
}

function parseReadInput(input: unknown): ReadRequest {
  const values = ToolInput.parse('read', input, ['path', 'offset', 'limit']);
  return {
    path: values.string('path', { nonEmpty: true }),
    offset: values.optionalPositiveInteger('offset') ?? 1,
    limit: values.optionalPositiveInteger('limit'),
  };
}

async function collectLines(
  env: ToolEnvironment,
  file: string,
  request: ReadRequest,
  signal: AbortSignal | undefined,
): Promise<CollectedLines | undefined> {
  const collector = new LineCollector(
    request.offset - 1,
    request.limit,
    env.limits,
  );
  const decoder = new TextDecoder('utf-8', { ignoreBOM: false });
  let sniffed = 0;
  for await (const chunk of env.fs.readStream(file)) {
    if (signal?.aborted) return undefined;
    if (sniffed < BINARY_SNIFF_BYTES) {
      if (chunk.subarray(0, BINARY_SNIFF_BYTES - sniffed).includes(0)) {
        throw new ToolFailure(
          'binary_file',
          `${request.path} looks like a binary file. read supports text files only.`,
        );
      }
      sniffed += chunk.length;
    }
    collector.push(decoder.decode(chunk, { stream: true }));
  }
  collector.push(decoder.decode());
  return collector.finish();
}

function formatRead(
  request: ReadRequest,
  collected: CollectedLines,
  limits: OutputLimits,
): WorkspaceToolResult {
  const { offset, limit } = request;
  const { totalLines } = collected;
  if (totalLines === 0 && offset === 1) {
    return success(`(${request.path} is empty)`);
  }
  if (offset > totalLines) {
    return failure(
      'offset_out_of_range',
      `Offset ${offset} is beyond the end of ${request.path} (${totalLines} lines total).`,
    );
  }
  const content = collected.shown.join('\n');
  if (collected.longFirstLine !== undefined) {
    const next =
      offset < totalLines
        ? ` Use offset=${offset + 1} to continue with the next line.`
        : '';
    return success(
      `${collected.longFirstLine.head}\n\n[Line ${offset} is ${formatSize(collected.longFirstLine.bytes)}, more than the ${formatSize(limits.maxBytes)} output limit; only its beginning is shown.${next}]`,
    );
  }
  const lastShown = offset + collected.shown.length - 1;
  if (collected.truncated) {
    return success(
      `${content}\n\n[Showing lines ${offset}-${lastShown} of ${totalLines}. Use offset=${lastShown + 1} to continue.]`,
    );
  }
  if (limit !== undefined && lastShown < totalLines) {
    return success(
      `${content}\n\n[${totalLines - lastShown} more lines in the file. Use offset=${lastShown + 1} to continue.]`,
    );
  }
  return success(content);
}
