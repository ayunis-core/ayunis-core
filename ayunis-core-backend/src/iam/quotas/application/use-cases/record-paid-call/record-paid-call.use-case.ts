import { Injectable } from '@nestjs/common';
import { PaidCallBilling } from 'src/iam/quotas/application/services/paid-call-billing.service';
import { RecordPaidCallCommand } from './record-paid-call.command';

/**
 * Records what a call consumed and resolves once its usage is persisted, so
 * the caller hands out the result only after it is charged. A paid call that
 * reported no usage fails with the caller's `missingUsage` error; a free one
 * records nothing.
 */
@Injectable()
export class RecordPaidCallUseCase {
  constructor(private readonly paidCalls: PaidCallBilling) {}

  // No @HandleUnexpectedErrors: the caller's `missingUsage` error and the
  // usage collection error reach the caller unchanged.
  async execute<Quantities>(
    command: RecordPaidCallCommand<Quantities>,
  ): Promise<void> {
    await this.paidCalls.record(
      command.billing,
      command.pricing,
      command.quantities,
      {
        missingUsage: command.missingUsage,
        requestId: command.requestId,
        mode: command.mode,
        executionPath: command.executionPath,
      },
    );
  }
}
