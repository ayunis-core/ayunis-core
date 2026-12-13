import { Injectable } from '@nestjs/common';
import { PaidCallBilling } from 'src/iam/quotas/application/services/paid-call-billing.service';
import { AdmitPaidCallCommand } from './admit-paid-call.command';

/**
 * Refuses a paid provider call once the organization's budget or the
 * attributed user's, team's or API key's credit limit is exhausted. A free
 * call is never refused. Run it before every paid call, including retries.
 */
@Injectable()
export class AdmitPaidCallUseCase {
  constructor(private readonly paidCalls: PaidCallBilling) {}

  // No @HandleUnexpectedErrors: callers classify the refusal by its type,
  // so every error reaches them unchanged.
  async execute(command: AdmitPaidCallCommand): Promise<void> {
    await this.paidCalls.admit(command.billing, command.pricing);
  }
}
