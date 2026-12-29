import path from 'node:path';

import type { WorkspaceToolContext, WorkspaceToolResult } from '../contracts';
import { ToolInput } from '../input';
import { untilSettledOrAborted } from '../mutation-queue';
import { MUTATION_ABORTED_RESULT, failure, success } from '../tool-failure';
import type { ToolEnvironment } from './tool-environment';

export const writeInputSchema = {
  type: 'object',
  properties: {
    path: {
      type: 'string',
      description:
        'Path to the file to write, relative to the working directory or absolute',
    },
    content: {
      type: 'string',
      description: 'Content to write to the file',
    },
  },
  required: ['path', 'content'],
  additionalProperties: false,
} as const;

export const WRITE_DESCRIPTION = [
  "Write content to a file. Creates the file if it doesn't exist, overwrites it if it does.",
  'Automatically creates parent directories.',
  'Use write only for new files or complete rewrites; use edit for targeted changes.',
  'Files must be inside the working directory.',
].join(' ');

export function createWriteHandler(env: ToolEnvironment) {
  return async (
    input: unknown,
    { signal }: WorkspaceToolContext,
  ): Promise<WorkspaceToolResult> => {
    const values = ToolInput.parse('write', input, ['path', 'content']);
    const target = values.string('path', { nonEmpty: true });
    const content = values.string('content', { nonEmpty: false });
    const resolved = await env.resolver.resolve(target, 'mutate');
    if (resolved.exists) {
      const stat = await env.fs.stat(resolved.canonical);
      if (stat.kind !== 'file') {
        return failure('not_a_file', `${target} exists and is not a file.`);
      }
    }
    const data = Buffer.from(content, 'utf-8');
    const task = env.mutationQueue.run(resolved.canonical, async () => {
      if (signal?.aborted) return undefined;
      await env.resolver.recheck(target, resolved.canonical);
      await env.fs.mkdir(path.dirname(resolved.canonical));
      const recheck = await env.resolver.recheck(target, resolved.canonical);
      if (signal?.aborted) return undefined;
      await env.fs.writeFile(resolved.canonical, data);
      return { existed: recheck.exists };
    });
    const settled = await untilSettledOrAborted(task, signal);
    if (settled?.value === undefined) return MUTATION_ABORTED_RESULT;
    const verb = settled.value.existed ? 'Overwrote' : 'Created';
    return success(`${verb} ${target} (${data.length} bytes).`);
  };
}
