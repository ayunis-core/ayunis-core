import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import type { LanguageModel } from 'src/domain/models/domain/models/language.model';
import type { PermittedLanguageModel } from 'src/domain/models/domain/permitted-model.entity';
import { ModelMode } from 'src/domain/models/domain/value-objects/model-mode.enum';
import { GetFreeFallbackModelUseCase } from 'src/domain/models/application/use-cases/get-free-fallback-model/get-free-fallback-model.use-case';
import { GetFreeFallbackModelQuery } from 'src/domain/models/application/use-cases/get-free-fallback-model/get-free-fallback-model.query';
import type { Thread } from 'src/domain/threads/domain/thread.entity';
import { TokenPricing } from 'src/iam/quotas/application/models/call-pricing.model';
import { FairUseLimitReachedError } from 'src/iam/quotas/application/quotas.errors';
import { CheckFairUseUseCase } from 'src/iam/quotas/application/use-cases/check-fair-use/check-fair-use.use-case';
import { CheckFairUseQuery } from 'src/iam/quotas/application/use-cases/check-fair-use/check-fair-use.query';
import { FairUseCheckpoint } from 'src/iam/quotas/domain/fair-use-checkpoint';
import {
  RunNudgeInput,
  RunToolContinuationInput,
  RunUserInput,
  type RunInput,
} from 'src/domain/runs/domain/run-input.entity';
import { RunNoModelFoundError } from 'src/domain/runs/application/runs.errors';
import type { RunProfileInput } from 'src/domain/runs/application/models/run-profiles/run-profile-input.model';
import { RunFairUseNotice } from 'src/domain/runs/domain/run-fair-use-notice';
import { EffectiveRunModelResolverService } from './effective-run-model-resolver.service';
import {
  PersonalContextAccessService,
  type PersonalContextAccess,
} from './personal-context-access.service';

export interface AdmittedRunModel {
  readonly model: LanguageModel;
  readonly isAnonymous: boolean;
  readonly personalContext: PersonalContextAccess;
  /** Set when fair use refused the thread's model and the run continues on a free one. */
  readonly fairUseNotice?: RunFairUseNotice;
}

interface Principal {
  userId: UUID;
  orgId: UUID;
}

interface FairUseAdmission {
  thread: Thread;
  permit: PermittedLanguageModel;
  input: RunInput;
  isAnonymous: boolean;
  principal: Principal;
}

interface AdmittedPermit {
  permit: PermittedLanguageModel;
  fairUseNotice?: RunFairUseNotice;
}

/**
 * Admits a model for one run: the user's current effective grant of the
 * thread's model, the fair-use preflight, and what the admitted grant allows
 * the run. When fair use refuses the thread's model, an Auto chat runs on
 * the user's free fallback model instead; the thread keeps its model, so the
 * next run tries it again.
 */
@Injectable()
export class RunModelAdmissionService {
  private readonly logger = new Logger(RunModelAdmissionService.name);

  constructor(
    private readonly effectiveRunModelResolver: EffectiveRunModelResolverService,
    private readonly checkFairUseUseCase: CheckFairUseUseCase,
    private readonly getFreeFallbackModelUseCase: GetFreeFallbackModelUseCase,
    private readonly personalContextAccess: PersonalContextAccessService,
  ) {}

  async admit(
    thread: Thread,
    profile: RunProfileInput,
    input: RunInput,
    principal: Principal,
  ): Promise<AdmittedRunModel> {
    const storedPermit = thread.model;
    if (!storedPermit) {
      throw new RunNoModelFoundError({ threadId: thread.id });
    }
    const effectivePermit = await this.effectiveRunModelResolver.resolve({
      storedPermit,
      ...principal,
    });
    const isAnonymous = thread.isAnonymous || effectivePermit.anonymousOnly;
    const { permit, fairUseNotice } = await this.admitFairUse({
      thread,
      permit: effectivePermit,
      input,
      isAnonymous,
      principal,
    });
    return {
      model: permit.model,
      isAnonymous,
      personalContext: await this.personalContextAccess.resolve({
        profile,
        orgId: principal.orgId,
        isAnonymous,
        permit,
      }),
      fairUseNotice,
    };
  }

  private async admitFairUse(
    admission: FairUseAdmission,
  ): Promise<AdmittedPermit> {
    try {
      await this.checkFairUseUseCase.execute(
        new CheckFairUseQuery(
          admission.principal,
          TokenPricing.of(admission.permit.model),
          fairUseCheckpointOf(admission.input),
        ),
      );
      return { permit: admission.permit };
    } catch (error) {
      if (!(error instanceof FairUseLimitReachedError)) throw error;
      return this.continueOnFreeModel(admission, error);
    }
  }

  private async continueOnFreeModel(
    { thread, input, isAnonymous, principal }: FairUseAdmission,
    refusal: FairUseLimitReachedError,
  ): Promise<AdmittedPermit> {
    const fallback = await this.getFreeFallbackModelUseCase.execute(
      new GetFreeFallbackModelQuery(
        principal.orgId,
        principal.userId,
        isAnonymous,
        input instanceof RunUserInput && input.pendingImages.length > 0,
      ),
    );
    const fallbackModelName = fallback?.model.displayName;
    if (!fallback || thread.mode !== ModelMode.AUTO) {
      throw refusal.withFallbackModel(fallbackModelName);
    }
    this.logger.log(
      { threadId: thread.id, fallbackModelId: fallback.model.id },
      'Fair use refused the thread model; running on the free fallback',
    );
    const { availableAt, window } = refusal.metadata;
    return {
      permit: fallback,
      fairUseNotice: new RunFairUseNotice({
        availableAt,
        window,
        fallbackModelName,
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
