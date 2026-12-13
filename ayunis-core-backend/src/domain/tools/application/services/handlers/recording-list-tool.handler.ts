import { Injectable, Logger } from '@nestjs/common';
import { ListSearchableRecordingsQuery } from 'src/domain/recordings/application/use-cases/list-searchable-recordings/list-searchable-recordings.query';
import { ListSearchableRecordingsUseCase } from 'src/domain/recordings/application/use-cases/list-searchable-recordings/list-searchable-recordings.use-case';
import {
  ToolExecutionContext,
  ToolExecutionHandler,
} from 'src/domain/tools/application/ports/execution.handler.port';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import {
  RECORDING_LIST_LIMIT,
  type RecordingListParameters,
  RecordingListTool,
} from 'src/domain/tools/domain/tools/recording-list-tool.entity';

@Injectable()
export class RecordingListToolHandler extends ToolExecutionHandler {
  private readonly logger = new Logger(RecordingListToolHandler.name);

  constructor(
    private readonly listRecordings: ListSearchableRecordingsUseCase,
  ) {
    super();
  }

  async execute(params: {
    tool: RecordingListTool;
    input: Record<string, unknown>;
    context: ToolExecutionContext;
  }): Promise<string> {
    const { tool, input, context } = params;
    this.logger.log(
      { threadId: context.threadId, workspaceId: tool.scope.workspaceId },
      'execute',
    );
    const { name, speaker, uploadedFrom, uploadedTo } = validateInput(
      tool,
      input,
    );
    const { recordings, more } = await this.listRecordings.execute(
      new ListSearchableRecordingsQuery(
        tool.scope.workspaceId,
        { name, speaker, uploaded: { from: uploadedFrom, to: uploadedTo } },
        RECORDING_LIST_LIMIT,
      ),
    );
    return JSON.stringify({
      recordings: recordings.map((recording) => ({
        recordingId: recording.id,
        name: recording.name,
        uploadedAt: recording.uploadedAt.toISOString(),
      })),
      ...(more && {
        note: `More recordings match; only the ${RECORDING_LIST_LIMIT} newest are listed. To list older ones, pass the uploadedAt of the last one listed as uploadedTo, or narrow the filters.`,
      }),
    });
  }
}

// A schema violation must reach the model so it can correct the call;
// ExecuteToolUseCase hides raw errors from it.
function validateInput(
  tool: RecordingListTool,
  input: Record<string, unknown>,
): RecordingListParameters {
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
