import { Injectable } from '@nestjs/common';
import { FeatureFlag } from 'src/config/feature-flag';
import { AssembleToolUseCase } from 'src/domain/tools/application/use-cases/assemble-tool/assemble-tool.use-case';
import { RecordingSearchScope } from 'src/domain/tools/domain/tools/recording-search-tool.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import { assembleTools } from 'src/domain/runs/application/run-capabilities/assemble-tools.helper';
import { ResolveFeatureFlagsQuery } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.query';
import { ResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.use-case';
import type { RunCapabilityContext } from 'src/domain/runs/application/run-capabilities/run-capability-context';
import type {
  CapabilityContribution,
  RunCapability,
} from 'src/domain/runs/application/run-capabilities/run-capability';

/**
 * `recording_search`, `recording_list` and `recording_list_turns` in every
 * chat. The readable recordings are resolved when a tool runs and never
 * listed in the prompt, so their number does not grow the prompt.
 */
@Injectable()
export class RecordingsCapability implements RunCapability {
  readonly id = 'recordings';
  readonly description =
    'Search the transcripts and summaries of meeting recordings when the user asks about meetings or what was said in them.';

  constructor(
    private readonly assembleToolUseCase: AssembleToolUseCase,
    private readonly resolveFeatureFlagsUseCase: ResolveFeatureFlagsUseCase,
  ) {}

  async contribute(
    context: RunCapabilityContext,
  ): Promise<CapabilityContribution> {
    if (!context.model.canUseTools) return {};
    const flags = await this.resolveFeatureFlagsUseCase.execute(
      new ResolveFeatureFlagsQuery(context.orgId),
    );
    if (!flags[FeatureFlag.Recordings].enabled) return {};
    const tools = await assembleTools(
      this.assembleToolUseCase,
      [
        ToolType.RECORDING_SEARCH,
        ToolType.RECORDING_LIST,
        ToolType.RECORDING_LIST_TURNS,
      ],
      new RecordingSearchScope(context.thread.workspaceId ?? null),
    );
    return { tools };
  }
}
