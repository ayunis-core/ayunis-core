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
import type { ReservedMemoryKey } from 'src/domain/memory/domain/memory.constants';
import { GetDefaultModelQuery } from 'src/domain/models/application/use-cases/get-default-model/get-default-model.query';
import { GetDefaultModelUseCase } from 'src/domain/models/application/use-cases/get-default-model/get-default-model.use-case';
import { GetEffectiveLanguageModelsQuery } from 'src/domain/models/application/use-cases/get-effective-language-models/get-effective-language-models.query';
import { GetEffectiveLanguageModelsUseCase } from 'src/domain/models/application/use-cases/get-effective-language-models/get-effective-language-models.use-case';
import {
  isMemoryAvailable,
  type PermittedLanguageModel,
} from 'src/domain/models/domain/permitted-model.entity';
import { GetUserSystemPromptUseCase } from 'src/domain/chat-settings/application/use-cases/get-user-system-prompt/get-user-system-prompt.use-case';
import { HasPersonalSkillUseCase } from 'src/domain/skills/application/use-cases/has-personal-skill/has-personal-skill.use-case';
import { HasThreadsUseCase } from 'src/domain/threads/application/use-cases/has-threads/has-threads.use-case';
import { ResolveFeatureFlagsQuery } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.query';
import { ResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.use-case';
import { OnboardingUnexpectedError } from 'src/iam/onboarding/application/onboarding.errors';
import { OnboardingStage } from 'src/iam/onboarding/domain/value-objects/onboarding-stage.enum';
import { HasPermissionQuery } from 'src/iam/permissions/application/use-cases/has-permission/has-permission.query';
import { HasPermissionUseCase } from 'src/iam/permissions/application/use-cases/has-permission/has-permission.use-case';
import { Permission } from 'src/iam/permissions/domain/value-objects/permission.enum';
import { UserRole } from 'src/iam/users/domain/value-objects/role.object';
import { FindOrgByIdQuery } from 'src/iam/orgs/application/use-cases/find-org-by-id/find-org-by-id.query';
import { FindOrgByIdUseCase } from 'src/iam/orgs/application/use-cases/find-org-by-id/find-org-by-id.use-case';
import type { OnboardingStageResult } from './onboarding-stage-result';

const PERSONAL_MEMORY_KEY: ReservedMemoryKey = 'personal';
const NO_STAGE: OnboardingStageResult = {
  stage: null,
  modelId: null,
  orgName: null,
  orgSetup: false,
};

/** Where a profile chat would keep the profile, and the model it runs on. */
interface ProfileTarget {
  readonly store: 'memory' | 'instructions';
  readonly modelId: UUID | null;
}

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
  async execute(): Promise<OnboardingStageResult> {
    const user = getRequiredUserContext(this.contextService);
    this.logger.log({ userId: user.userId }, 'execute');
    if (!(await this.isMemoryEnabled(user.orgId))) return NO_STAGE;
    const target = await this.findProfileTarget(user);
    if (!(await this.isProfileSaved(target.store))) {
      return this.profileStage(user, target.modelId);
    }
    return (await this.isFirstSkillPending(user))
      ? { ...NO_STAGE, stage: OnboardingStage.FIRST_SKILL }
      : NO_STAGE;
  }

  private async isProfileSaved(
    store: ProfileTarget['store'],
  ): Promise<boolean> {
    if (store === 'memory') return this.hasPersonalMemory();
    const prompt = await this.getUserSystemPromptUseCase.execute();
    return !!prompt?.systemPrompt.trim();
  }

  private async hasPersonalMemory(): Promise<boolean> {
    const entries = await this.findUserMemoryUseCase.execute();
    return entries.some(
      (entry) =>
        entry.key === PERSONAL_MEMORY_KEY && entry.content.trim() !== '',
    );
  }

  /**
   * Without a model there is no profile chat, but an admin whose organization
   * is not set up yet is still welcomed: the setup is where models get enabled.
   */
  private async profileStage(
    user: UserContext,
    modelId: UUID | null,
  ): Promise<OnboardingStageResult> {
    if (await this.hasThreadsUseCase.execute()) {
      return modelId
        ? { ...NO_STAGE, stage: OnboardingStage.PROFILE, modelId }
        : NO_STAGE;
    }
    const org = await this.findOrgByIdUseCase.execute(
      new FindOrgByIdQuery(user.orgId),
    );
    const orgSetup =
      user.role === UserRole.ADMIN && org.setupCompletedAt === null;
    if (!modelId && !orgSetup) return NO_STAGE;
    return {
      stage: OnboardingStage.WELCOME,
      modelId,
      orgName: org.name,
      orgSetup,
    };
  }

  /**
   * A profile chat saves the profile with a tool, so its model needs tools;
   * the run gives it no onboarding instructions otherwise. Memory is used
   * when a model qualifies for it.
   */
  private async findProfileTarget({
    userId,
    orgId,
  }: UserContext): Promise<ProfileTarget> {
    const { models } = await this.getEffectiveLanguageModelsUseCase.execute(
      new GetEffectiveLanguageModelsQuery(orgId, userId),
    );
    const withTools = models.filter((permit) => permit.model.canUseTools);
    const withMemory = withTools.filter((permit) => isMemoryAvailable(permit));
    if (withMemory.length > 0) {
      return {
        store: 'memory',
        modelId: await this.pickModel(withMemory, userId, orgId),
      };
    }
    // An anonymous run must not write the personal instructions.
    const named = withTools.filter((permit) => !permit.anonymousOnly);
    return {
      store: 'instructions',
      modelId:
        named.length > 0 ? await this.pickModel(named, userId, orgId) : null,
    };
  }

  /** The user's default model if it qualifies, else the alphabetically first. */
  private async pickModel(
    qualifying: PermittedLanguageModel[],
    userId: UUID,
    orgId: UUID,
  ): Promise<UUID> {
    const sorted = [...qualifying].sort((a, b) =>
      a.model.name.localeCompare(b.model.name),
    );
    // Every qualifying model is usable without anonymous mode, so a default exists.
    const defaultModel = await this.getDefaultModelUseCase.execute(
      new GetDefaultModelQuery({ orgId, userId, excludeAnonymousOnly: true }),
    );
    return (sorted.find((permit) => permit.id === defaultModel.id) ?? sorted[0])
      .id;
  }

  private async isMemoryEnabled(orgId: UUID): Promise<boolean> {
    const flags = await this.resolveFeatureFlagsUseCase.execute(
      new ResolveFeatureFlagsQuery(orgId),
    );
    return flags[FeatureFlag.Memory].enabled;
  }

  private async isFirstSkillPending({
    orgId,
    role,
  }: UserContext): Promise<boolean> {
    const mayCreateSkills = await this.hasPermissionUseCase.execute(
      new HasPermissionQuery(orgId, role, Permission.MANAGE_SKILLS),
    );
    if (!mayCreateSkills) return false;
    return !(await this.hasPersonalSkillUseCase.execute());
  }
}
