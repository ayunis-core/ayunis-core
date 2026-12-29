import path from 'node:path';

import type { WorkspaceFileSystem } from './operations';
import { errorCode, isNotFoundError } from './operations';
import { ToolFailure } from './tool-failure';

/**
 * `read` may additionally open the read-only directories; `mutate` (write,
 * edit) and the shell are confined to the working directory.
 */
export type PathAccess = 'read' | 'mutate';

export interface ResolvedPath {
  /** Absolute path with every symbolic link resolved; all I/O uses it. */
  readonly canonical: string;
  readonly exists: boolean;
}

function isWithin(parent: string, child: string): boolean {
  const relative = path.relative(parent, child);
  return (
    relative === '' ||
    (relative !== '..' &&
      !relative.startsWith(`..${path.sep}`) &&
      !path.isAbsolute(relative))
  );
}

/**
 * The single path policy shared by all file tools. A path is accepted when it
 * lies inside an allowed root both lexically and after resolving symbolic
 * links. For a path that does not exist yet, the nearest existing ancestor is
 * resolved instead, so a new file can't be created through a link that
 * points outside.
 */
export class WorkspacePathResolver {
  private readonly root: string;
  private readonly readOnlyRoots: readonly string[];

  constructor(
    private readonly fs: WorkspaceFileSystem,
    workingDirectory: string,
    readOnlyDirectories: readonly string[],
  ) {
    this.root = path.resolve(workingDirectory);
    this.readOnlyRoots = readOnlyDirectories.map((dir) => path.resolve(dir));
  }

  /** The canonical working directory; fails when it does not exist. */
  async canonicalRoot(): Promise<string> {
    try {
      return await this.fs.realpath(this.root);
    } catch (error) {
      if (isNotFoundError(error)) {
        throw new ToolFailure(
          'workspace_missing',
          `The working directory ${this.root} does not exist.`,
        );
      }
      throw error;
    }
  }

  async resolve(input: string, access: PathAccess): Promise<ResolvedPath> {
    if (input.includes('\0')) {
      throw new ToolFailure('invalid_input', 'The path contains a NUL byte.');
    }
    const lexical = path.resolve(this.root, input);
    const canonicalRoots = await this.canonicalRoots(access);
    if (!this.isLexicallyAllowed(lexical, canonicalRoots, access)) {
      throw new ToolFailure('path_not_allowed', outsideMessage(input, access));
    }
    const resolved = await this.canonicalize(input, lexical);
    if (!canonicalRoots.some((root) => isWithin(root, resolved.canonical))) {
      throw new ToolFailure(
        'path_not_allowed',
        `${input} resolves through a symbolic link to a location ${outsideWhere(access)}.`,
      );
    }
    return resolved;
  }

  /**
   * Resolves a path again once its mutation is about to run: links may have
   * changed while it waited. It must still resolve, inside the working
   * directory, to the path that was queued.
   */
  async recheck(input: string, expected: string): Promise<ResolvedPath> {
    const again = await this.resolve(input, 'mutate');
    if (again.canonical !== expected) {
      throw new ToolFailure(
        'path_not_allowed',
        `${input} now resolves to a different location; nothing was changed.`,
      );
    }
    return again;
  }

  private async canonicalRoots(access: PathAccess): Promise<string[]> {
    const roots = [await this.canonicalRoot()];
    if (access === 'mutate') {
      return roots;
    }
    for (const dir of this.readOnlyRoots) {
      const canonical = await this.fs.realpath(dir).catch((error: unknown) => {
        if (isNotFoundError(error)) return undefined;
        throw error;
      });
      if (canonical !== undefined) roots.push(canonical);
    }
    return roots;
  }

  private isLexicallyAllowed(
    lexical: string,
    canonicalRoots: readonly string[],
    access: PathAccess,
  ): boolean {
    const configured =
      access === 'read' ? [this.root, ...this.readOnlyRoots] : [this.root];
    return [...configured, ...canonicalRoots].some((root) =>
      isWithin(root, lexical),
    );
  }

  private async canonicalize(
    input: string,
    lexical: string,
  ): Promise<ResolvedPath> {
    const missing: string[] = [];
    let current = lexical;
    for (;;) {
      const canonical = await this.tryRealpath(input, current);
      if (canonical !== undefined) {
        if (missing.length === 0) return { canonical, exists: true };
        await this.assertNoDanglingLink(input, canonical, missing[0]);
        return { canonical: path.join(canonical, ...missing), exists: false };
      }
      const parent = path.dirname(current);
      if (parent === current) {
        throw new ToolFailure('not_found', `${input} does not exist.`);
      }
      missing.unshift(path.basename(current));
      current = parent;
    }
  }

  private async tryRealpath(
    input: string,
    candidate: string,
  ): Promise<string | undefined> {
    try {
      return await this.fs.realpath(candidate);
    } catch (error) {
      if (isNotFoundError(error)) return undefined;
      if (errorCode(error) === 'ELOOP') {
        throw new ToolFailure(
          'path_not_allowed',
          `${input} contains a symbolic link loop.`,
        );
      }
      throw error;
    }
  }

  /**
   * The first missing segment must be absent. If it exists, it is a symbolic
   * link whose target does not exist (or a file in place of a directory);
   * writing through it would create its target, wherever it points.
   */
  private async assertNoDanglingLink(
    input: string,
    existingAncestor: string,
    firstMissing: string,
  ): Promise<void> {
    const entry = path.join(existingAncestor, firstMissing);
    const stat = await this.fs.stat(entry).catch((error: unknown) => {
      if (isNotFoundError(error)) return undefined;
      throw error;
    });
    if (stat === undefined) return;
    if (stat.kind === 'symlink') {
      throw new ToolFailure(
        'path_not_allowed',
        `${input} goes through a symbolic link whose target does not exist.`,
      );
    }
    throw new ToolFailure(
      'not_found',
      `${input} does not exist: a part of the path is not a directory.`,
    );
  }
}

function outsideWhere(access: PathAccess): string {
  return access === 'read'
    ? 'outside the working directory and the read-only directories'
    : 'outside the working directory';
}

function outsideMessage(input: string, access: PathAccess): string {
  return `${input} is ${outsideWhere(access)}.`;
}
