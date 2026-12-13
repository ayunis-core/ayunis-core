import { Injectable } from '@nestjs/common';
import { InferenceAdmissionGuard } from 'src/iam/quotas/application/services/inference-admission-guard.service';
import { EnsureCreditsAvailableQuery } from './ensure-credits-available.query';

/**
 * Refuses work that will incur paid calls later, such as an upload or a
 * knowledge-base sync, with the same credit refusal a paid call gets.
 * `isCreditExhaustion` tells these refusals apart.
 */
@Injectable()
export class EnsureCreditsAvailableUseCase {
  constructor(private readonly admission: InferenceAdmissionGuard) {}

  // No @HandleUnexpectedErrors: callers classify the refusal by its type,
  // so every error reaches them unchanged.
  async execute(query: EnsureCreditsAvailableQuery): Promise<void> {
    await this.admission.ensureCreditsAvailable(query.principal);
  }
}
