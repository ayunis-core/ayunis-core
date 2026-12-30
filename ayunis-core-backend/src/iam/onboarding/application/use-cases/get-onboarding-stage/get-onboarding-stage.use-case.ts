import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { ContextService } from 'src/common/context/services/context.service';
import {
  getRequiredUserContext,
  type UserContext,
} from 'src/common/context/required-context';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { FeatureFlag } from 'src/config/feature-flag';
import { FindUserMemoryUseCase } from 'src/domain/memory/application/use-cases/find-user-memory/find-user-memory.use-case';
import { GetDefaultModelQuery } from 'src/domain/models/application/use-cases/get-default-model/get-default-model.query';
import { GetDefaultModelUseCase } from 'src/domain/models/application/use-cases/get-default-model/get-default-model.use-case';
import { GetEffectiveLanguageModelsQuery } from 'src/domain/models/application/use-cases/get-effective-language-models/get-effective-language-models.query';
import { GetEffectiveLanguageModelsUseCase } from 'src/domain/models/application/use-cases/get-effective-language-models/get-effective-language-models.use-case';
import type { PermittedLanguageModel } from 'src/domain/models/domain/permitted-model.entity';
import { GetUserSystemPromptUseCase } from 'src/domain/chat-settings/application/use-cases/get-user-system-prompt/get-user-system-prompt.use-case';
import { HasPersonalSkillUseCase } from 'src/domain/skills/application/use-cases/has-personal-skill/has-personal-skill.use-case';
import { HasThreadsUseCase } from 'src/domain/threads/application/use-cases/has-threads/has-threads.use-case';
import { ResolveFeatureFlagsQuery } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.query';
import { ResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.use-case';
import { OnboardingUnexpectedError } from 'src/iam/onboarding/application/onboarding.errors';
import {
  decideFirstSkillStage,
  decideProfileStage,
  decideWelcomeStage,
  NO_ONBOARDING_STAGE,
  type OnboardingStageDecision,
} from 'src/iam/onboarding/domain/onboarding-stage';
import {
  isProfileInInstructions,
  isProfileInMemory,
  pickProfileModel,
  selectProfileTarget,
  type ProfileTarget,
} from 'src/iam/onboarding/domain/profile-target';
import { HasPermissionQuery } from 'src/iam/permissions/application/use-cases/has-permission/has-permission.query';
import { HasPermissionUseCase } from 'src/iam/permissions/application/use-cases/has-permission/has-permission.use-case';
import { Permission } from 'src/iam/permissions/domain/value-objects/permission.enum';
import { FindOrgByIdQuery } from 'src/iam/orgs/application/use-cases/find-org-by-id/find-org-by-id.query';
import { FindOrgByIdUseCase } from 'src/iam/orgs/application/use-cases/find-org-by-id/find-org-by-id.use-case';

/**
 * Which onboarding the user should see, worked out afresh on every request;
 * none while the user's org has the memory feature off. The profile goes into
 * memory when a model with memory and tools is available, otherwise into the
 * user's personal instructions, which needs a model with tools that is not
 * anonymous-only. While it is missing:
 * `welcome` until the user has any chat, then `profile`. Once it is saved:
 * `first_skill` until they own a personal skill, provided they may create one.
 */
@Injectable()
export class GetOnboardingStageUseCase {
  private readonly logger = new Logger(GetOnboardingStageUseCase.name);

  constructor(
    private readonly resolveFeatureFlagsUseCase: ResolveFeatureFlagsUseCase,
    private readonly contextService: ContextService,
    private readonly findUserMemoryUseCase: FindUserMemoryUseCase,
    private readonly getEffectiveLanguageModelsUseCase: GetEffectiveLanguageModelsUseCase,
    private readonly getDefaultModelUseCase: GetDefaultModelUseCase,
    private readonly hasPersonalSkillUseCase: HasPersonalSkillUseCase,
    private readonly hasPermissionUseCase: HasPermissionUseCase,
    private readonly hasThreadsUseCase: HasThreadsUseCase,
    private readonly findOrgByIdUseCase: FindOrgByIdUseCase,
    private readonly getUserSystemPromptUseCase: GetUserSystemPromptUseCase,
  ) {}

  @HandleUnexpectedErrors(OnboardingUnexpectedError)
  async execute(): Promise<OnboardingStageDecision> {
    const user = getRequiredUserContext(this.contextService);
    this.logger.log({ userId: user.userId }, 'execute');
    if (!(await this.isMemoryEnabled(user.orgId))) return NO_ONBOARDING_STAGE;
    const { store, qualifyingModels } = await this.findProfileTarget(user);
    const modelId = await this.findProfileModelId(qualifyingModels, user);
    return (await this.isProfileSaved(store))
      ? this.stageWithProfile(user)
      : this.stageWithoutProfile(user, modelId);
  }

  private async isMemoryEnabled(orgId: UUID): Promise<boolean> {
    const flags = await this.resolveFeatureFlagsUseCase.execute(
      new ResolveFeatureFlagsQuery(orgId),
    );
    return flags[FeatureFlag.Memory].enabled;
  }

  private async findProfileTarget({
    userId,
    orgId,
  }: UserContext): Promise<ProfileTarget> {
    const { models } = await this.getEffectiveLanguageModelsUseCase.execute(
      new GetEffectiveLanguageModelsQuery(orgId, userId),
    );
    return selectProfileTarget(models);
  }

  private async findProfileModelId(
    qualifyingModels: PermittedLanguageModel[],
    { userId, orgId }: UserContext,
  ): Promise<UUID | null> {
    if (qualifyingModels.length === 0) return null;
    // Every qualifying model is usable without anonymous mode, so a default exists.
    const defaultModel = await this.getDefaultModelUseCase.execute(
      new GetDefaultModelQuery({ orgId, userId, excludeAnonymousOnly: true }),
    );
    return pickProfileModel(qualifyingModels, defaultModel.id);
  }

  private async isProfileSaved(
    store: ProfileTarget['store'],
  ): Promise<boolean> {
    if (store === 'memory') {
      return isProfileInMemory(await this.findUserMemoryUseCase.execute());
    }
    const prompt = await this.getUserSystemPromptUseCase.execute();
    return isProfileInInstructions(prompt?.systemPrompt);
  }

  private async stageWithoutProfile(
    { orgId, role }: UserContext,
    modelId: UUID | null,
  ): Promise<OnboardingStageDecision> {
    if (await this.hasThreadsUseCase.execute()) {
      return decideProfileStage(modelId);
    }
    const org = await this.findOrgByIdUseCase.execute(
      new FindOrgByIdQuery(orgId),
    );
    return decideWelcomeStage({
      modelId,
      role,
      orgName: org.name,
      orgSetupCompletedAt: org.setupCompletedAt,
    });
  }

  private async stageWithProfile({
    orgId,
    role,
  }: UserContext): Promise<OnboardingStageDecision> {
    const mayCreateSkills = await this.hasPermissionUseCase.execute(
      new HasPermissionQuery(orgId, role, Permission.MANAGE_SKILLS),
    );
    return decideFirstSkillStage({
      mayCreateSkills,
      ownsPersonalSkill:
        mayCreateSkills && (await this.hasPersonalSkillUseCase.execute()),
    });
  }
}
