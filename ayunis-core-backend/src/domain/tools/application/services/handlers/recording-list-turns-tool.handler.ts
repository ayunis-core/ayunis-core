import { Injectable, Logger } from '@nestjs/common';
import { MAX_ANONYMOUS_TOOL_RESULT_LENGTH } from 'src/common/util/tool-result-limits';
import type {
  RecordingTurn,
  RecordingTurns,
} from 'src/domain/recordings/application/models/recording-search.model';
import { ListRecordingTurnsQuery } from 'src/domain/recordings/application/use-cases/list-recording-turns/list-recording-turns.query';
import { ListRecordingTurnsUseCase } from 'src/domain/recordings/application/use-cases/list-recording-turns/list-recording-turns.use-case';
import {
  ToolExecutionContext,
  ToolExecutionHandler,
} from 'src/domain/tools/application/ports/execution.handler.port';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import { pageOfTurns } from 'src/domain/tools/application/util/recording-turns-page.util';
import {
  type RecordingListTurnsParameters,
  RecordingListTurnsTool,
} from 'src/domain/tools/domain/tools/recording-list-turns-tool.entity';
import { formatTimestamp } from 'src/domain/transcriptions/domain/transcript-turns';

// Room for the digits of fromSeconds in the cut-off note.
const CURSOR_RESERVE = 100;

const NOT_FOUND = JSON.stringify({
  turns: [],
  note: 'No readable recording has this recordingId. Find the recordings and their recordingId with recording_list.',
});

@Injectable()
export class RecordingListTurnsToolHandler extends ToolExecutionHandler {
  private readonly logger = new Logger(RecordingListTurnsToolHandler.name);

  constructor(private readonly listTurns: ListRecordingTurnsUseCase) {
    super();
  }

  async execute(params: {
    tool: RecordingListTurnsTool;
    input: Record<string, unknown>;
    context: ToolExecutionContext;
  }): Promise<string> {
    const { tool, input, context } = params;
    this.logger.log(
      { threadId: context.threadId, workspaceId: tool.scope.workspaceId },
      'execute',
    );
    const { recordingId, speaker, fromSeconds } = validateInput(tool, input);
    if (!recordingId) return NOT_FOUND;
    const found = await this.listTurns.execute(
      new ListRecordingTurnsQuery(tool.scope.workspaceId, recordingId, {
        speaker,
        fromSeconds,
      }),
    );
    return found ? toToolResult(found, speaker) : NOT_FOUND;
  }
}

/** As many turns as the tool output budget holds, and where to read on. */
function toToolResult(found: RecordingTurns, speaker?: string): string {
  const { recording } = found;
  const head = {
    recordingId: recording.id,
    recordingName: recording.name,
    uploadedAt: recording.uploadedAt.toISOString(),
  };
  const envelope = JSON.stringify({
    ...head,
    turns: [],
    ...cutOff(0, speaker),
  }).length;
  const page = pageOfTurns(
    found.turns,
    (turn) => JSON.stringify(toToolTurn(turn)).length + 1,
    MAX_ANONYMOUS_TOOL_RESULT_LENGTH - envelope - CURSOR_RESERVE,
  );
  return JSON.stringify({
    ...head,
    turns: page.turns.map(toToolTurn),
    ...(page.fromSeconds !== null && cutOff(page.fromSeconds, speaker)),
  });
}

function cutOff(fromSeconds: number, speaker?: string) {
  const same =
    speaker === undefined ? 'recordingId' : 'recordingId and speaker';
  return {
    note: `Cut off at the output limit; more turns follow. To read on, call recording_list_turns again with the same ${same} and fromSeconds ${fromSeconds}.`,
    fromSeconds,
  };
}

function toToolTurn(turn: RecordingTurn) {
  return {
    ...(turn.chunkId && { chunkId: turn.chunkId }),
    start: formatTimestamp(turn.start),
    end: formatTimestamp(turn.end),
    ...(turn.speaker !== null && { speaker: turn.speaker }),
    text: turn.text,
  };
}

// A schema violation must reach the model so it can correct the call;
// ExecuteToolUseCase hides raw errors from it.
function validateInput(
  tool: RecordingListTurnsTool,
  input: Record<string, unknown>,
): RecordingListTurnsParameters {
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
