import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import type { LanguageModel } from 'src/domain/models/domain/models/language.model';
import type { Thread } from 'src/domain/threads/domain/thread.entity';
import { TokenPricing } from 'src/iam/quotas/application/models/call-pricing.model';
import { CheckFairUseUseCase } from 'src/iam/quotas/application/use-cases/check-fair-use/check-fair-use.use-case';
import { CheckFairUseQuery } from 'src/iam/quotas/application/use-cases/check-fair-use/check-fair-use.query';
import { FairUseCheckpoint } from 'src/iam/quotas/domain/fair-use-checkpoint';
import {
  RunNudgeInput,
  RunToolContinuationInput,
  type RunInput,
} from 'src/domain/runs/domain/run-input.entity';
import { RunNoModelFoundError } from 'src/domain/runs/application/runs.errors';
import type { RunProfileInput } from 'src/domain/runs/application/models/run-profiles/run-profile-input.model';
import { EffectiveRunModelResolverService } from './effective-run-model-resolver.service';
import {
  PersonalContextAccessService,
  type PersonalContextAccess,
} from './personal-context-access.service';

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
    input: RunInput,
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
      new CheckFairUseQuery(
        { userId, orgId },
        TokenPricing.of(permit.model),
        fairUseCheckpointOf(input),
      ),
    );
    const isAnonymous = thread.isAnonymous || permit.anonymousOnly;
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

/**
 * Tool results, tool decisions and a routine's nudge continue a run that was
 * already accepted, so they may go on up to the in-run ceiling.
 */
function fairUseCheckpointOf(input: RunInput): FairUseCheckpoint {
  return input instanceof RunToolContinuationInput ||
    input instanceof RunNudgeInput
    ? FairUseCheckpoint.IN_RUN
    : FairUseCheckpoint.START;
}
