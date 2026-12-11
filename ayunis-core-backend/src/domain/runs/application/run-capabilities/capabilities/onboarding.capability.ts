import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FeatureFlag } from 'src/config/features.config';
import { ThreadOriginKind } from 'src/domain/threads/domain/thread-origin';
import { OnboardingStage } from 'src/iam/onboarding/domain/value-objects/onboarding-stage.enum';
import { FindOrgByIdQuery } from 'src/iam/orgs/application/use-cases/find-org-by-id/find-org-by-id.query';
import { FindOrgByIdUseCase } from 'src/iam/orgs/application/use-cases/find-org-by-id/find-org-by-id.use-case';
import { AssembleToolUseCase } from 'src/domain/tools/application/use-cases/assemble-tool/assemble-tool.use-case';
import { assembleTools } from 'src/domain/runs/application/run-capabilities/assemble-tools.helper';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import type { RunCapabilityContext } from 'src/domain/runs/application/run-capabilities/run-capability-context';
import {
  PromptSlot,
  type CapabilityAssemblyState,
  type CapabilityContribution,
  type RunCapability,
} from 'src/domain/runs/application/run-capabilities/run-capability';
import {
  firstSkillInstructions,
  profileInstructions,
  type ProfileStore,
} from './onboarding-instructions';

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
 * whole onboarding stays behind the memory feature flag. Skills are created through
 * `SkillsCapability` and suggested from the marketplace through
 * `MarketplaceCapability`; the capability reads the tools contributed before
 * it, so it must come after both.
 */
@Injectable()
export class OnboardingCapability implements RunCapability {
  constructor(
    private readonly configService: ConfigService,
    private readonly findOrgByIdUseCase: FindOrgByIdUseCase,
    private readonly assembleToolUseCase: AssembleToolUseCase,
  ) {}

  async contribute(
    context: RunCapabilityContext,
    state: CapabilityAssemblyState,
  ): Promise<CapabilityContribution> {
    const { origin } = context.thread;
    if (origin.kind !== ThreadOriginKind.ONBOARDING || !this.isEnabled()) {
      return {};
    }
    if (!context.model.canUseTools) return {};
    const plan = await this.planFor(
      origin.stage,
      context,
      state.reservedToolNames,
    );
    if (!plan) return {};
    return {
      tools: await assembleTools(this.assembleToolUseCase, plan.tools),
      sections: [{ slot: PromptSlot.RESOURCES, content: plan.instructions }],
    };
  }

  private async planFor(
    stage: OnboardingStage,
    context: RunCapabilityContext,
    tools: ReadonlySet<string>,
  ): Promise<OnboardingPlan | null> {
    const canCreateSkills = tools.has(ToolType.CREATE_SKILL);
    const withMarketplace = tools.has(ToolType.MARKETPLACE_SEARCH);
    if (stage === OnboardingStage.FIRST_SKILL) {
      return canCreateSkills
        ? {
            instructions: firstSkillInstructions({ withMarketplace }),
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
      }),
      tools:
        store === 'instructions'
          ? [ToolType.ASK_USER, ToolType.SET_USER_INSTRUCTIONS]
          : [ToolType.ASK_USER],
    };
  }

  private isEnabled(): boolean {
    return Boolean(
      this.configService.get<boolean>(`features.${FeatureFlag.Memory}`),
    );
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
