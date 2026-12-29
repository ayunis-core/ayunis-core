import { FILE_HEADERS_ONLY, formatPatch, structuredPatch } from 'diff';

import type { WorkspaceToolContext, WorkspaceToolResult } from '../contracts';
import { ToolInput } from '../input';
import { utf8Length } from '../limits';
import { untilSettledOrAborted } from '../mutation-queue';
import {
  MUTATION_ABORTED_RESULT,
  failure,
  success,
  ToolFailure,
} from '../tool-failure';
import type { EditedText, TextEdit } from './apply-edits';
import { applyEdits } from './apply-edits';
import type { ToolEnvironment } from './tool-environment';

const DIFF_MAX_LINES = 200;
const DIFF_MAX_BYTES = 16 * 1024;
const DIFF_TIMEOUT_MS = 500;

export const editInputSchema = {
  type: 'object',
  properties: {
    path: {
      type: 'string',
      description:
        'Path to the file to edit, relative to the working directory or absolute',
    },
    edits: {
      type: 'array',
      minItems: 1,
      description:
        'One or more targeted replacements. Each edit is matched against the original file, not incrementally. Do not include overlapping or nested edits. If two changes touch the same block or nearby lines, merge them into one edit instead.',
      items: {
        type: 'object',
        properties: {
          oldText: {
            type: 'string',
            minLength: 1,
            description:
              'Exact text for one targeted replacement. It must be unique in the original file and must not overlap with any other edits[].oldText in the same call.',
          },
          newText: {
            type: 'string',
            description: 'Replacement text for this targeted edit.',
          },
        },
        required: ['oldText', 'newText'],
        additionalProperties: false,
      },
    },
  },
  required: ['path', 'edits'],
  additionalProperties: false,
} as const;

export const EDIT_DESCRIPTION = [
  'Edit a single file using exact text replacement.',
  'Every edits[].oldText must match a unique, non-overlapping region of the original file exactly, including whitespace.',
  'If two changes affect the same block or nearby lines, merge them into one edit instead of emitting overlapping edits.',
  'Do not include large unchanged regions just to connect distant changes. Batch changes to one file in a single call.',
  'Either all edits are applied or none.',
].join(' ');

interface EditRequest {
  readonly path: string;
  readonly edits: readonly TextEdit[];
}

export function createEditHandler(env: ToolEnvironment) {
  return async (
    input: unknown,
    { signal }: WorkspaceToolContext,
  ): Promise<WorkspaceToolResult> => {
    const request = parseEditInput(input);
    const resolved = await env.resolver.resolve(request.path, 'mutate');
    if (!resolved.exists) {
      return failure('not_found', `File not found: ${request.path}`);
    }
    const file = resolved.canonical;
    const task = env.mutationQueue.run(file, async () => {
      if (signal?.aborted) return undefined;
      const current = await env.resolver.recheck(request.path, file);
      if (!current.exists) {
        throw new ToolFailure('not_found', `File not found: ${request.path}`);
      }
      const stat = await env.fs.stat(file);
      if (stat.kind !== 'file') {
        throw new ToolFailure('not_a_file', `${request.path} is not a file.`);
      }
      const original = decodeUtf8(await env.fs.readFile(file), request.path);
      const edited = applyEdits(original, request.edits);
      if (signal?.aborted) return undefined;
      await env.fs.writeFile(file, Buffer.from(edited.content, 'utf-8'));
      return edited;
    });
    const settled = await untilSettledOrAborted(task, signal);
    if (settled?.value === undefined) return MUTATION_ABORTED_RESULT;
    return success(describeEdit(request, settled.value));
  };
}

function parseEditInput(input: unknown): EditRequest {
  const values = ToolInput.parse('edit', input, ['path', 'edits']);
  const path = values.string('path', { nonEmpty: true });
  const edits = values.array('edits').map((item, index) => {
    const edit = values.nested(`edits[${index}]`, item, ['oldText', 'newText']);
    return {
      oldText: edit.string('oldText', { nonEmpty: true }),
      newText: edit.string('newText', { nonEmpty: false }),
    };
  });
  return { path, edits };
}

function decodeUtf8(bytes: Uint8Array, displayPath: string): string {
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(
      bytes,
    );
  } catch {
    throw new ToolFailure(
      'invalid_utf8',
      `${displayPath} is not valid UTF-8 text; edit only changes UTF-8 text files.`,
    );
  }
}

function describeEdit(request: EditRequest, edited: EditedText): string {
  const count = request.edits.length;
  const summary = `Edited ${request.path}: replaced ${count} ${count === 1 ? 'block' : 'blocks'}.`;
  const diff = boundedDiff(request.path, edited);
  return diff === undefined ? summary : `${summary}\n\n${diff}`;
}

function boundedDiff(
  displayPath: string,
  edited: EditedText,
): string | undefined {
  const patch = structuredPatch(
    displayPath,
    displayPath,
    edited.before,
    edited.after,
    undefined,
    undefined,
    { context: 3, timeout: DIFF_TIMEOUT_MS },
  );
  if (patch === undefined) return undefined;
  const lines = formatPatch(patch, FILE_HEADERS_ONLY).trimEnd().split('\n');
  const kept: string[] = [];
  let bytes = 0;
  for (const line of lines) {
    bytes += utf8Length(line) + 1;
    if (kept.length >= DIFF_MAX_LINES || bytes > DIFF_MAX_BYTES) break;
    kept.push(line);
  }
  const omitted = lines.length - kept.length;
  return omitted === 0
    ? kept.join('\n')
    : `${kept.join('\n')}\n[Diff truncated: ${omitted} more lines.]`;
}
