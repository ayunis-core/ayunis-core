import { Injectable } from '@nestjs/common';
import { FeatureFlag } from 'src/config/feature-flag';
import { AssembleToolUseCase } from 'src/domain/tools/application/use-cases/assemble-tool/assemble-tool.use-case';
import { RecordingSearchScope } from 'src/domain/tools/domain/tools/recording-search-tool.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import { ThreadOriginKind } from 'src/domain/threads/domain/thread-origin';
import { assembleTools } from 'src/domain/runs/application/util/run-capabilities/assemble-tools.util';
import { ResolveFeatureFlagsQuery } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.query';
import { ResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.use-case';
import type { RunCapabilityContext } from 'src/domain/runs/application/models/run-capabilities/run-capability-context.model';
import type {
  CapabilityContribution,
  RunCapability,
} from 'src/domain/runs/application/models/run-capabilities/run-capability.model';

/**
 * `recording_search`, `recording_list` and `recording_list_turns` in every
 * chat. The readable recordings are resolved when a tool runs and never
 * listed in the prompt, so their number does not grow the prompt.
 */
@Injectable()
export class RecordingsCapability implements RunCapability {
  readonly id = 'recordings';
  readonly description =
    'Search, list and read meeting recordings: their transcripts, summaries and speakers. Load it when the user asks about a meeting, what was said or decided in it, or who said what (Besprechung, Sitzung, Meeting, Protokoll, Aufnahme).';

  constructor(
    private readonly assembleToolUseCase: AssembleToolUseCase,
    private readonly resolveFeatureFlagsUseCase: ResolveFeatureFlagsUseCase,
  ) {}

  /** A chat started from a recording points to recording_search for it. */
  isRequiredBy(context: RunCapabilityContext): boolean {
    return context.thread.origin.kind === ThreadOriginKind.RECORDING;
  }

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
