import { selectServingSubscription } from 'src/iam/subscriptions/domain/subscription-selection';
import { assertNoAccessOverlap } from 'src/iam/subscriptions/domain/subscription-overlap';
import {
  endedNow,
  hasSameTerms,
  needsReplacement,
  replacedAccessEnd,
  selectSuperseded,
  selectSyncSubscription,
  syncedAccessStart,
} from 'src/iam/subscriptions/domain/subscription-sync';
import { Injectable, Logger } from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import type { UUID } from 'crypto';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import type { PendingSubscriptionEvent } from 'src/iam/subscriptions/application/models/pending-subscription-event.model';
import type {
  SubscriptionSyncState,
  SubscriptionSyncData,
} from 'src/iam/subscriptions/application/models/subscription-sync-state.model';
import { SubscriptionRepository } from 'src/iam/subscriptions/application/ports/subscription.repository.port';
import { SubscriptionFactory } from 'src/iam/subscriptions/application/services/subscription-factory.service';
import {
  subscriptionSyncEvents,
  subscriptionBillingSyncEvent,
} from 'src/iam/subscriptions/application/util/subscription-sync-events.util';
import { AcquireSeatAllocationLockUseCase } from 'src/iam/subscriptions/application/use-cases/acquire-seat-allocation-lock/acquire-seat-allocation-lock.use-case';
import { UnexpectedSubscriptionError } from 'src/iam/subscriptions/application/subscription.errors';
import { Subscription } from 'src/iam/subscriptions/domain/subscription.entity';
import { OldSubscriptionDisposition } from 'src/iam/subscriptions/domain/value-objects/old-subscription-disposition.enum';

export interface ApplySubscriptionSyncResult {
  changed: boolean;
  subscription: Subscription | null;
  events: PendingSubscriptionEvent[];
}

@Injectable()
export class ApplySubscriptionSyncUseCase {
  private readonly logger = new Logger(ApplySubscriptionSyncUseCase.name);

  constructor(
    private readonly subscriptions: SubscriptionRepository,
    private readonly factory: SubscriptionFactory,
    private readonly allocationLock: AcquireSeatAllocationLockUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedSubscriptionError)
  @Transactional()
  async execute(
    state: SubscriptionSyncState,
  ): Promise<ApplySubscriptionSyncResult> {
    this.logger.log(
      { orgId: state.orgId },
      'Applying synchronized subscription state',
    );
    await this.allocationLock.execute(state.orgId);
    const all = await this.subscriptions.findByOrgId(state.orgId);
    selectServingSubscription(all, state.orgId); // refuses several at once
    if (!state.subscription) {
      const open = all.filter((entry) => entry.hasUnendedAccessPeriod());
      const events = await this.endSubscriptions(open);
      return { changed: open.length > 0, subscription: null, events };
    }
    return this.applyState(state.orgId, state.subscription, all);
  }

  private async applyState(
    orgId: UUID,
    data: SubscriptionSyncData,
    all: Subscription[],
  ): Promise<ApplySubscriptionSyncResult> {
    const current = selectSyncSubscription(all, data.startsAt);
    const superseded = selectSuperseded(all, current);
    const retired = new Map(
      superseded.map((entry) => [entry.id, endedNow(entry)]),
    );
    const projected = all.map((entry) => retired.get(entry.id) ?? entry);
    const applied = await this.applyActive(orgId, data, current, projected);
    const events = await this.endSubscriptions(superseded);
    return {
      ...applied,
      changed: applied.changed || superseded.length > 0,
      events: [...events, ...applied.events],
    };
  }

  private async applyActive(
    orgId: UUID,
    data: SubscriptionSyncData,
    current: Subscription | null,
    all: Subscription[],
  ): Promise<ApplySubscriptionSyncResult> {
    const replaced =
      current && needsReplacement(current, data) ? current : null;
    const updated = replaced ? null : current;
    const others = all.filter(({ id }) => id !== current?.id);
    const startsAt = syncedAccessStart(data.startsAt, others, replaced);
    const candidate = await this.buildCandidate(orgId, data, updated, startsAt);
    assertNoAccessOverlap(candidate, others);
    if (updated) return this.update(updated, candidate);
    if (replaced) return this.replace(replaced, candidate);
    return this.create(candidate);
  }

  private async buildCandidate(
    orgId: UUID,
    data: SubscriptionSyncData,
    updated: Subscription | null,
    startsAt: Date,
  ): Promise<Subscription> {
    const candidate = await this.factory.build(
      {
        ...data.billingInfo,
        orgId,
        type: data.type,
        noOfSeats: data.noOfSeats,
        monthlyCredits: data.monthlyCredits,
        startsAt,
        endsAt: data.endsAt ?? undefined,
        cancelledAt: data.cancelledAt,
        renewalCycleAnchor: data.startsAt,
      },
      updated?.hasUnendedAccessPeriod() ? updated : undefined,
    );
    if (updated) candidate.continueFrom(updated);
    candidate.settleSyncedCancellation(updated);
    return candidate;
  }

  private async create(
    candidate: Subscription,
  ): Promise<ApplySubscriptionSyncResult> {
    const saved = await this.subscriptions.create(candidate);
    return {
      changed: true,
      subscription: saved,
      events: subscriptionSyncEvents(null, saved, true),
    };
  }

  private async update(
    current: Subscription,
    candidate: Subscription,
  ): Promise<ApplySubscriptionSyncResult> {
    if (hasSameTerms(current, candidate)) {
      return { changed: false, subscription: current, events: [] };
    }
    candidate.markUpdated(new Date());
    const saved = await this.subscriptions.update(candidate);
    const events = subscriptionSyncEvents(current, saved, false);
    if (!current.billingInfo.hasSameDetails(saved.billingInfo))
      events.push(subscriptionBillingSyncEvent(saved));
    return { changed: true, subscription: saved, events };
  }

  private async replace(
    current: Subscription,
    candidate: Subscription,
  ): Promise<ApplySubscriptionSyncResult> {
    const now = new Date();
    const oldAccessEndsAt = replacedAccessEnd(current, candidate.startsAt, now);
    const saved = await this.subscriptions.replace({
      oldSubscriptionId: current.id,
      disposition: OldSubscriptionDisposition.CANCEL,
      oldAccessEndsAt,
      oldCancelledAt: current.cancelledAt,
      newSubscription: candidate,
    });
    const ended = current.clone();
    ended.endAccess(oldAccessEndsAt, now);
    const events = [
      ...subscriptionSyncEvents(current, ended, false),
      ...subscriptionSyncEvents(null, saved, true),
    ];
    return { changed: true, subscription: saved, events };
  }

  private async endSubscriptions(
    subscriptions: Subscription[],
  ): Promise<PendingSubscriptionEvent[]> {
    const events: PendingSubscriptionEvent[] = [];
    for (const previous of subscriptions) {
      const saved = await this.subscriptions.update(endedNow(previous));
      events.push(...subscriptionSyncEvents(previous, saved, false));
    }
    return events;
  }
}
