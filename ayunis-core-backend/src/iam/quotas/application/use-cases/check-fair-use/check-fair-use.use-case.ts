import { Injectable } from '@nestjs/common';
import { InferenceAdmissionGuard } from 'src/iam/quotas/application/services/inference-admission-guard.service';
import { CheckFairUseQuery } from './check-fair-use.query';

/**
 * The fair-use preflight of inference work: charges the user one message of
 * the model's tier and refuses the work once that bucket is used up. API-key
 * principals, usage-based organizations and `ZERO`-tier models are exempt.
 */
@Injectable()
export class CheckFairUseUseCase {
  constructor(private readonly admission: InferenceAdmissionGuard) {}

  // No @HandleUnexpectedErrors: callers classify the refusal by its type,
  // so every error reaches them unchanged.
  async execute(query: CheckFairUseQuery): Promise<void> {
    await this.admission.preflight(query.principal, query.model);
  }
}
