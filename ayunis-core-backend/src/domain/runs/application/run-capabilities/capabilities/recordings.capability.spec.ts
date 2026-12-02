import { randomUUID } from 'crypto';
import {
  aCapabilityContext,
  aThread,
  createAssembleToolUseCase,
  toolNames,
} from 'src/domain/runs/testing/run-capability.fixture';
import type { RecordingListTool } from 'src/domain/tools/domain/tools/recording-list-tool.entity';
import type { RecordingListTurnsTool } from 'src/domain/tools/domain/tools/recording-list-turns-tool.entity';
import type { RecordingSearchTool } from 'src/domain/tools/domain/tools/recording-search-tool.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import { RecordingsCapability } from './recordings.capability';

describe('RecordingsCapability', () => {
  function capability(recordingsEnabled: boolean) {
    return new RecordingsCapability(createAssembleToolUseCase(), {
      get: () => recordingsEnabled,
    } as never);
  }

  function workspacesOf(tools: readonly unknown[] = []) {
    return tools.map(
      (tool) =>
        (
          tool as
            RecordingSearchTool | RecordingListTool | RecordingListTurnsTool
        ).scope.workspaceId,
    );
  }

  it('offers recording_search, recording_list and recording_list_turns in a personal chat without workspace recordings', async () => {
    const contribution =
      await capability(true).contribute(aCapabilityContext());

    expect(toolNames(contribution)).toEqual([
      ToolType.RECORDING_SEARCH,
      ToolType.RECORDING_LIST,
      ToolType.RECORDING_LIST_TURNS,
    ]);
    expect(workspacesOf(contribution.tools)).toEqual([null, null, null]);
    expect(contribution.sections ?? []).toEqual([]);
  });

  it("scopes the recording tools in a workspace chat to that workspace's recordings", async () => {
    const workspaceId = randomUUID();

    const contribution = await capability(true).contribute(
      aCapabilityContext({ thread: aThread({ workspaceId }) }),
    );

    expect(workspacesOf(contribution.tools)).toEqual([
      workspaceId,
      workspaceId,
      workspaceId,
    ]);
  });

  it('offers nothing with recordings turned off', async () => {
    const contribution =
      await capability(false).contribute(aCapabilityContext());

    expect(toolNames(contribution)).toEqual([]);
  });

  it('offers nothing to a model that cannot use tools', async () => {
    const contribution = await capability(true).contribute(
      aCapabilityContext({ canUseTools: false }),
    );

    expect(toolNames(contribution)).toEqual([]);
  });
});
