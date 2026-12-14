import { Injectable } from '@nestjs/common';
import { AssembleToolUseCase } from 'src/domain/tools/application/use-cases/assemble-tool/assemble-tool.use-case';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import { assembleTools } from 'src/domain/runs/application/util/run-capabilities/assemble-tools.util';
import type { RunCapabilityContext } from 'src/domain/runs/application/models/run-capabilities/run-capability-context.model';
import type {
  CapabilityContribution,
  RunCapability,
} from 'src/domain/runs/application/models/run-capabilities/run-capability.model';

/**
 * `ask_user`, which only the web chat can answer with its question card, so
 * only the web surface lists this capability.
 */
@Injectable()
export class AskUserCapability implements RunCapability {
  readonly id = 'ask_user';
  readonly description =
    'Ask the user questions they answer by picking options.';

  constructor(private readonly assembleToolUseCase: AssembleToolUseCase) {}

  async contribute(
    context: RunCapabilityContext,
  ): Promise<CapabilityContribution> {
    if (!context.model.canUseTools) return {};
    return {
      tools: await assembleTools(this.assembleToolUseCase, [ToolType.ASK_USER]),
    };
  }
}
