import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import type { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { isEffectivelyAnonymous } from 'src/domain/models/domain/permitted-model.entity';
import type { Thread } from 'src/domain/threads/domain/thread.entity';
import { CheckFairUseUseCase } from 'src/iam/quotas/application/use-cases/check-fair-use/check-fair-use.use-case';
import { CheckFairUseQuery } from 'src/iam/quotas/application/use-cases/check-fair-use/check-fair-use.query';
import { RunNoModelFoundError } from 'src/domain/runs/application/runs.errors';
import type { RunProfileInput } from 'src/domain/runs/application/models/run-profiles/run-profile-input.model';
import { EffectiveRunModelResolverService } from './effective-run-model-resolver.service';
import type { PersonalContextAccess } from 'src/domain/runs/domain/personal-context';
import { PersonalContextAccessService } from './personal-context-access.service';

export interface AdmittedRunModel {
  readonly model: LanguageModel;
  readonly isAnonymous: boolean;
  readonly personalContext: PersonalContextAccess;
}

/**
 * Admits the thread's model for one run: the user's current effective grant
 * of it, the fair-use preflight, and what that grant allows the run.
 */
@Injectable()
export class RunModelAdmissionService {
  constructor(
    private readonly effectiveRunModelResolver: EffectiveRunModelResolverService,
    private readonly checkFairUseUseCase: CheckFairUseUseCase,
    private readonly personalContextAccess: PersonalContextAccessService,
  ) {}

  async admit(
    thread: Thread,
    profile: RunProfileInput,
    { userId, orgId }: { userId: UUID; orgId: UUID },
  ): Promise<AdmittedRunModel> {
    const storedPermit = thread.model;
    if (!storedPermit) {
      throw new RunNoModelFoundError({ threadId: thread.id });
    }
    const permit = await this.effectiveRunModelResolver.resolve({
      storedPermit,
      userId,
      orgId,
    });
    await this.checkFairUseUseCase.execute(
      new CheckFairUseQuery({ userId, orgId }, permit.model),
    );
    const isAnonymous = isEffectivelyAnonymous(thread.isAnonymous, permit);
    return {
      model: permit.model,
      isAnonymous,
      personalContext: await this.personalContextAccess.resolve({
        profile,
        orgId,
        isAnonymous,
        permit,
      }),
    };
  }
}
