import { randomUUID, type UUID } from 'crypto';
import { FeatureFlag } from 'src/config/feature-flag';
import { createResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/application/testing/feature-flags.fixtures';
import {
  TEST_ORG_ID,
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
  const OTHER_ORG_ID = '44444444-4444-4444-8444-444444444444' as UUID;

  function capability(recordingsEnabled: boolean) {
    return new RecordingsCapability(
      createAssembleToolUseCase(),
      createResolveFeatureFlagsUseCase({
        [TEST_ORG_ID]: recordingsEnabled ? [FeatureFlag.Recordings] : [],
        [OTHER_ORG_ID]: [FeatureFlag.Recordings],
      }),
    );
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

  it('offers nothing in a chat of an org with recordings off, even while another org has them on', async () => {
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
