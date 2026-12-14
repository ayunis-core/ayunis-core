import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import { FeatureFlag } from 'src/config/feature-flag';
import { ThreadOriginKind } from 'src/domain/threads/domain/thread-origin';
import { ResolveFeatureFlagsQuery } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.query';
import { ResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.use-case';
import { OnboardingStage } from 'src/iam/onboarding/domain/value-objects/onboarding-stage.enum';
import { FindOrgByIdQuery } from 'src/iam/orgs/application/use-cases/find-org-by-id/find-org-by-id.query';
import { FindOrgByIdUseCase } from 'src/iam/orgs/application/use-cases/find-org-by-id/find-org-by-id.use-case';
import { AssembleToolUseCase } from 'src/domain/tools/application/use-cases/assemble-tool/assemble-tool.use-case';
import { assembleTools } from 'src/domain/runs/application/util/run-capabilities/assemble-tools.util';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import type { RunCapabilityContext } from 'src/domain/runs/application/models/run-capabilities/run-capability-context.model';
import { loadToolsHints } from 'src/domain/runs/application/util/run-capabilities/load-tools-hint.util';
import {
  PromptSlot,
  type CapabilityAssemblyState,
  type CapabilityContribution,
  type RunCapability,
} from 'src/domain/runs/application/models/run-capabilities/run-capability.model';
import {
  firstSkillInstructions,
  profileInstructions,
  type ProfileStore,
} from 'src/domain/runs/application/util/run-capabilities/capabilities/onboarding-instructions.util';

interface OnboardingPlan {
  readonly instructions: string;
  readonly tools: readonly ToolType[];
}

/**
 * What an onboarding chat is for, by its stage, and `ask_user` so the user can
 * answer by picking options. A welcome or profile chat keeps what it learns in
 * memory (written through `MemoryCapability`) when the run has memory, and
 * otherwise in the user's personal instructions with `set_user_instructions`,
 * so onboarding works for users whose models have no memory access. The
 * whole onboarding stays behind the memory feature flag. Skills are created and
 * suggested from the marketplace through `SkillManagementCapability`; the
 * capability reads the tools contributed before it, offered or loadable, so it
 * must come after it.
 */
@Injectable()
export class OnboardingCapability implements RunCapability {
  readonly id = 'onboarding';
  readonly description = 'Guidance for onboarding chats.';

  constructor(
    private readonly resolveFeatureFlagsUseCase: ResolveFeatureFlagsUseCase,
    private readonly findOrgByIdUseCase: FindOrgByIdUseCase,
    private readonly assembleToolUseCase: AssembleToolUseCase,
  ) {}

  async contribute(
    context: RunCapabilityContext,
    state: CapabilityAssemblyState,
  ): Promise<CapabilityContribution> {
    const { origin } = context.thread;
    if (origin.kind !== ThreadOriginKind.ONBOARDING) return {};
    if (!context.model.canUseTools) return {};
    if (!(await this.isEnabled(context.orgId))) return {};
    const plan = await this.planFor(origin.stage, context, state);
    if (!plan) return {};
    return {
      tools: await assembleTools(this.assembleToolUseCase, plan.tools),
      sections: [{ slot: PromptSlot.RESOURCES, content: plan.instructions }],
    };
  }

  private async planFor(
    stage: OnboardingStage,
    context: RunCapabilityContext,
    state: CapabilityAssemblyState,
  ): Promise<OnboardingPlan | null> {
    const canCreateSkills = state.reservedToolNames.has(ToolType.CREATE_SKILL);
    const withMarketplace = state.reservedToolNames.has(
      ToolType.MARKETPLACE_SEARCH,
    );
    const loadHints = loadToolsHints(state, [
      ToolType.CREATE_SKILL,
      ToolType.MARKETPLACE_SEARCH,
    ]);
    if (stage === OnboardingStage.FIRST_SKILL) {
      return canCreateSkills
        ? {
            instructions: firstSkillInstructions({
              withMarketplace,
              loadHints,
            }),
            tools: [ToolType.ASK_USER],
          }
        : null;
    }
    const store = profileStoreOf(context);
    if (!store) return null;
    const org = await this.findOrgByIdUseCase.execute(
      new FindOrgByIdQuery(context.orgId),
    );
    return {
      instructions: profileInstructions({
        firstTime: stage === OnboardingStage.WELCOME,
        store,
        orgName: org.name,
        withSkills: canCreateSkills,
        withMarketplace,
        loadHints,
      }),
      tools:
        store === 'instructions'
          ? [ToolType.ASK_USER, ToolType.SET_USER_INSTRUCTIONS]
          : [ToolType.ASK_USER],
    };
  }

  private async isEnabled(orgId: UUID): Promise<boolean> {
    const flags = await this.resolveFeatureFlagsUseCase.execute(
      new ResolveFeatureFlagsQuery(orgId),
    );
    return flags[FeatureFlag.Memory].enabled;
  }
}

/**
 * Memory when the run has it. Otherwise the personal instructions, except in
 * an anonymous run: they go into every later chat's system prompt, which
 * anonymization does not cover.
 */
function profileStoreOf(context: RunCapabilityContext): ProfileStore | null {
  if (context.personalContext.memory) return 'memory';
  return context.isAnonymous ? null : 'instructions';
}
