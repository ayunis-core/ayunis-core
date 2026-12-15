import type {
  BeforeModelTurnContext,
  Hook,
  Message,
} from '@ayunis/agent-runtime';
import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { GetSourcesByIdsQuery } from 'src/domain/sources/application/use-cases/get-sources-by-ids/get-sources-by-ids.query';
import { GetSourcesByIdsUseCase } from 'src/domain/sources/application/use-cases/get-sources-by-ids/get-sources-by-ids.use-case';
import { SourceStatus } from 'src/domain/sources/domain/source-status.enum';
import type { Source } from 'src/domain/sources/domain/source.entity';
import { FileSource } from 'src/domain/sources/domain/sources/text-source.entity';
import { FindThreadSourcesQuery } from 'src/domain/threads/application/use-cases/get-thread-sources/get-thread-sources.query';
import { GetThreadSourcesUseCase } from 'src/domain/threads/application/use-cases/get-thread-sources/get-thread-sources.use-case';
import type {
  CapabilityHookFactory,
  RunProfileHandle,
} from 'src/domain/runs/application/models/run-capabilities/run-capability.model';
import {
  SOURCE_IMPORT_ENDED_EVENT,
  SOURCE_IMPORT_STARTED_EVENT,
} from 'src/domain/runs/application/util/agent-runtime/source-import-events.util';
import type { ImportedSource } from 'src/domain/runs/domain/run-source-import';

export const SOURCE_IMPORT_WAIT_LIMIT_MS = 15 * 60_000;
export const SOURCE_IMPORT_POLL_INTERVAL_MS = 2_000;

const MCP_TOOL_NAME_PREFIX = 'mcp__';

interface SourceImportHookParams {
  threadId: UUID;
  /** The thread's sources when the run was assembled. */
  knownSources: readonly Source[];
}

interface SourceImportState {
  readonly known: Set<UUID>;
  /** Sources imported since the last model call. */
  readonly imported: Map<UUID, Source>;
}

type WaitOutcome = 'processed' | 'limit_reached' | 'aborted' | 'failed';

/**
 * Lets the run wait before its next model call for the files that MCP calls
 * imported as thread sources, like a message waits for uploaded files: until
 * none of them is processing, for at most 15 minutes or until the run is
 * stopped. The refresh afterwards offers the source tools for them and lists
 * each as ready, failed or still processing.
 */
@Injectable()
export class SourceImportHookFactory {
  private readonly logger = new Logger(SourceImportHookFactory.name);

  constructor(
    private readonly getThreadSourcesUseCase: GetThreadSourcesUseCase,
    private readonly getSourcesByIdsUseCase: GetSourcesByIdsUseCase,
  ) {}

  create(params: SourceImportHookParams): CapabilityHookFactory {
    return (run) => {
      const state: SourceImportState = {
        known: new Set(params.knownSources.map((source) => source.id)),
        imported: new Map(),
      };
      return {
        name: 'ayunis-source-import',
        inheritToChildRuns: false,
        afterToolCall: async (ctx) => {
          if (ctx.outcome !== 'success') return;
          if (!ctx.toolCall.name.startsWith(MCP_TOOL_NAME_PREFIX)) return;
          await this.recordImports(params.threadId, state);
        },
        beforeModelTurn: async (ctx) => {
          // Confirmed calls run before the run's first model call.
          if (ctx.turn === 1 && endsWithMcpResult(ctx.messages)) {
            await this.recordImports(params.threadId, state);
          }
          if (state.imported.size === 0) return;
          const imported = [...state.imported.values()];
          state.imported.clear();
          await this.catchUp(ctx, imported, run, params.threadId);
        },
      } satisfies Hook;
    };
  }

  /** Sources the run has not seen yet are the call's imports. */
  private async recordImports(
    threadId: UUID,
    state: SourceImportState,
  ): Promise<void> {
    let sources: Source[];
    try {
      sources = await this.getThreadSourcesUseCase.execute(
        new FindThreadSourcesQuery(threadId),
      );
    } catch (error) {
      this.logger.warn(
        { threadId, err: error as Error },
        'Could not look up the sources an MCP call imported',
      );
      return;
    }
    for (const source of sources) {
      if (state.known.has(source.id)) continue;
      state.known.add(source.id);
      state.imported.set(source.id, source);
    }
  }

  /**
   * Waits for the imports still processing, then refreshes the run; a file
   * that was processed before needs the refresh all the same.
   */
  private async catchUp(
    ctx: BeforeModelTurnContext,
    imported: readonly Source[],
    run: RunProfileHandle,
    threadId: UUID,
  ): Promise<void> {
    const sources = imported.filter(
      ({ status }) => status === SourceStatus.PROCESSING,
    );
    if (sources.length > 0) {
      await this.waitForProcessing(ctx, sources, run, threadId);
    }
    // Stop may come during the last status check.
    if (run.signal?.aborted) return;
    await run.refresh(ctx);
  }

  private async waitForProcessing(
    ctx: BeforeModelTurnContext,
    sources: readonly Source[],
    run: RunProfileHandle,
    threadId: UUID,
  ): Promise<void> {
    const startedAt = Date.now();
    ctx.emit({
      name: SOURCE_IMPORT_STARTED_EVENT,
      data: sources.map(toImportedSource),
    });
    let outcome: WaitOutcome;
    try {
      outcome = await this.waitUntilProcessed(
        sources.map((source) => source.id),
        run.signal,
      );
    } catch (error) {
      this.logger.warn(
        { threadId, err: error as Error },
        'Could not check the processing of imported sources',
      );
      outcome = 'failed';
    } finally {
      ctx.emit({ name: SOURCE_IMPORT_ENDED_EVENT, data: {} });
    }
    this.logger.log(
      {
        threadId,
        sources: sources.length,
        outcome,
        waitedMs: Date.now() - startedAt,
      },
      'Waited for imported sources',
    );
  }

  private async waitUntilProcessed(
    sourceIds: UUID[],
    signal?: AbortSignal,
  ): Promise<WaitOutcome> {
    const deadline = Date.now() + SOURCE_IMPORT_WAIT_LIMIT_MS;
    for (;;) {
      if (signal?.aborted) return 'aborted';
      const sources = await this.getSourcesByIdsUseCase.execute(
        new GetSourcesByIdsQuery(sourceIds),
      );
      // A source removed meanwhile is no longer waited for.
      if (!sources.some(({ status }) => status === SourceStatus.PROCESSING)) {
        return 'processed';
      }
      const remaining = deadline - Date.now();
      if (remaining <= 0) return 'limit_reached';
      await sleep(Math.min(SOURCE_IMPORT_POLL_INTERVAL_MS, remaining), signal);
    }
  }
}

function endsWithMcpResult(messages: readonly Message[]): boolean {
  const last = messages.at(-1);
  if (last?.role !== 'tool_result') return false;
  return last.content.some(
    (content) =>
      content.type === 'tool_result' &&
      !content.isError &&
      content.toolName.startsWith(MCP_TOOL_NAME_PREFIX),
  );
}

function toImportedSource(source: Source): ImportedSource {
  return {
    id: source.id,
    name: source.name,
    ...(source instanceof FileSource ? { fileType: source.fileType } : {}),
  };
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal?.addEventListener('abort', done, { once: true });
  });
}
