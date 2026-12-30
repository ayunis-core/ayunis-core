import { assertCompleteCorrection } from 'src/iam/subscriptions/domain/subscription-overlap';
import { Injectable, Logger } from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import type { UUID } from 'crypto';
import { ContextService } from 'src/common/context/services/context.service';
import { isSuperAdmin } from 'src/common/context/required-context';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { SubscriptionRepository } from 'src/iam/subscriptions/application/ports/subscription.repository.port';
import {
  UnauthorizedSubscriptionAccessError,
  UnexpectedSubscriptionError,
} from 'src/iam/subscriptions/application/subscription.errors';
import { AcquireSeatAllocationLockUseCase } from 'src/iam/subscriptions/application/use-cases/acquire-seat-allocation-lock/acquire-seat-allocation-lock.use-case';
import type { Subscription } from 'src/iam/subscriptions/domain/subscription.entity';
import { ResolveSubscriptionOverlapCommand } from './resolve-subscription-overlap.command';

@Injectable()
export class ResolveSubscriptionOverlapUseCase {
  private readonly logger = new Logger(ResolveSubscriptionOverlapUseCase.name);

  constructor(
    private readonly subscriptionRepository: SubscriptionRepository,
    private readonly acquireAllocationLock: AcquireSeatAllocationLockUseCase,
    private readonly contextService: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedSubscriptionError)
  @Transactional()
  async execute(command: ResolveSubscriptionOverlapCommand): Promise<void> {
    this.assertSuperAdmin(command.requestingUserId, command.orgId);
    await this.acquireAllocationLock.execute(command.orgId);

    const subscriptions = await this.subscriptionRepository.findByOrgId(
      command.orgId,
    );
    const serving = subscriptions.filter((entry) => entry.isActive());
    const adjustments = this.endConflicting(command, serving);

    await this.subscriptionRepository.applyAccessEndAdjustments({
      orgId: command.orgId,
      requestingUserId: command.requestingUserId,
      reason: command.reason.trim(),
      adjustments,
    });

    this.logger.log(
      {
        orgId: command.orgId,
        requestingUserId: command.requestingUserId,
        authoritativeSubscriptionId: command.authoritativeSubscriptionId,
        adjustedSubscriptionIds: adjustments.map(
          ({ subscription }) => subscription.id,
        ),
        reason: command.reason.trim(),
      },
      'Resolved overlapping subscriptions',
    );
  }

  private endConflicting(
    command: ResolveSubscriptionOverlapCommand,
    serving: Subscription[],
  ): Array<{
    subscription: Subscription;
    previousAccessEndsAt: Date | null;
  }> {
    assertCompleteCorrection(command, serving);
    const byId = new Map(serving.map((entry) => [entry.id, entry]));
    const now = new Date();
    return command.adjustments.map(({ subscriptionId, endsAt }) => {
      const subscription = byId.get(subscriptionId)!;
      const previousAccessEndsAt = subscription.endsAt;
      subscription.correctAccessEnd(endsAt, now);
      return { subscription, previousAccessEndsAt };
    });
  }

  private assertSuperAdmin(requestingUserId: UUID, orgId: UUID): void {
    if (!isSuperAdmin(this.contextService)) {
      throw new UnauthorizedSubscriptionAccessError(requestingUserId, orgId);
    }
  }
}
