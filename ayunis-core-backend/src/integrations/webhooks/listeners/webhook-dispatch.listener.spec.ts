import { Test } from '@nestjs/testing';
import { EventEmitter2, EventEmitterModule } from '@nestjs/event-emitter';
import { runWithDeferredWebhookDelivery } from 'src/integrations/webhooks/application/context/webhook-delivery-context';
import type { UUID } from 'crypto';
import { EVENT_LISTENER_METADATA } from '@nestjs/event-emitter';
import { WebhookDispatchListener } from 'src/integrations/webhooks/listeners/webhook-dispatch.listener';
import { UserCreatedEvent } from 'src/iam/users/application/events/user-created.event';
import { UserUpdatedEvent } from 'src/iam/users/application/events/user-updated.event';
import { UserDeletedEvent } from 'src/iam/users/application/events/user-deleted.event';
import { OrgCreatedEvent } from 'src/iam/orgs/application/events/org-created.event';
import { SubscriptionMonthlyCreditsUpdatedEvent } from 'src/iam/subscriptions/application/events/subscription-monthly-credits-updated.event';
import { SubscriptionCreatedEvent } from 'src/iam/subscriptions/application/events/subscription-created.event';
import { SubscriptionCancelledEvent } from 'src/iam/subscriptions/application/events/subscription-cancelled.event';
import { SubscriptionExpiredEvent } from 'src/iam/subscriptions/application/events/subscription-expired.event';
import { SubscriptionUncancelledEvent } from 'src/iam/subscriptions/application/events/subscription-uncancelled.event';
import { SubscriptionSeatsUpdatedEvent } from 'src/iam/subscriptions/application/events/subscription-seats-updated.event';
import { SubscriptionBillingInfoUpdatedEvent } from 'src/iam/subscriptions/application/events/subscription-billing-info-updated.event';
import { UsageCollectedEvent } from 'src/domain/usage/application/events/usage-collected.event';
import { MonthlyCreditsSnapshotEvent } from 'src/domain/usage/application/events/monthly-credits-snapshot.event';
import { AddonActivatedEvent } from 'src/iam/addons/application/events/addon-activated.event';
import { AddonDeactivatedEvent } from 'src/iam/addons/application/events/addon-deactivated.event';
import { AddonType } from 'src/iam/addons/domain/value-objects/addon-type.enum';
import { UserMessageCreatedEvent } from 'src/domain/messages/application/events/user-message-created.event';
import { Usage } from 'src/domain/usage/domain/usage.entity';
import { ProviderModel } from 'src/domain/usage/domain/value-objects/provider-model';
import type { Consumption } from 'src/domain/usage/domain/consumptions/consumption';
import { AudioConsumption } from 'src/domain/usage/domain/consumptions/audio-consumption';
import {
  TokenConsumption,
  TokenRate,
} from 'src/domain/usage/domain/consumptions/token-consumption';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { Charge } from 'src/domain/usage/domain/value-objects/charge';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { ModelMode } from 'src/domain/models/domain/value-objects/model-mode.enum';
import { WebhookEventType } from 'src/integrations/webhooks/domain/value-objects/webhook-event-type.enum';
import { User } from 'src/iam/users/domain/user.entity';
import { Org } from 'src/iam/orgs/domain/org.entity';
import { SubscriptionType } from 'src/iam/subscriptions/domain/value-objects/subscription-type.enum';
import { RenewalCycle } from 'src/iam/subscriptions/domain/value-objects/renewal-cycle.enum';
import { UserRole } from 'src/iam/users/domain/value-objects/role.object';
import type { SendWebhookUseCase } from 'src/integrations/webhooks/application/use-cases/send-webhook/send-webhook.use-case';
import type { UsageCollectedWebhookPayload } from 'src/integrations/webhooks/domain/webhook-events/usage-collected.webhook-event';
import type { FindUserByIdUseCase } from 'src/iam/users/application/use-cases/find-user-by-id/find-user-by-id.use-case';
import type { FindOrgByIdUseCase } from 'src/iam/orgs/application/use-cases/find-org-by-id/find-org-by-id.use-case';
import type { ConfigService } from '@nestjs/config';
import type { SeatBasedSubscriptionEventData } from 'src/iam/subscriptions/application/events/subscription-event-data.types';
import { SkillUsedEvent } from 'src/domain/skills/application/events/skill-used.event';
import { ToolUsedEvent } from 'src/domain/runs/application/events/tool-used.event';
import { MarketplaceSkillInstalledEvent } from 'src/domain/skills/application/events/marketplace-skill-installed.event';
import { MarketplaceIntegrationInstalledEvent } from 'src/domain/mcp/application/events/marketplace-integration-installed.event';
import { WebhookDeliverySequencer } from 'src/integrations/webhooks/infrastructure/services/webhook-delivery-sequencer.service';
import { InviteCreatedEvent } from 'src/iam/invites/application/events/invite-created.event';
import { Invite } from 'src/iam/invites/domain/invite.entity';
import { OnboardingUpdatedEvent } from 'src/iam/onboarding/application/events/onboarding-updated.event';
import { AcademyProgressUpdatedEvent } from 'src/domain/academy/application/events/academy-progress-updated.event';

const USER_ID = '00000000-0000-0000-0000-000000000001' as UUID;
const ORG_ID = '00000000-0000-0000-0000-000000000002' as UUID;
const SUB_ID = '00000000-0000-0000-0000-000000000003' as UUID;
const THREAD_ID = '00000000-0000-0000-0000-000000000004' as UUID;
const MESSAGE_ID = '00000000-0000-0000-0000-000000000005' as UUID;
const SKILL_ID = '00000000-0000-0000-0000-000000000006' as UUID;
const INTEGRATION_ID = '00000000-0000-0000-0000-000000000007' as UUID;
const API_KEY_ID = '00000000-0000-0000-0000-000000000008' as UUID;
const INVITE_ID = '00000000-0000-0000-0000-000000000009' as UUID;

function makeUser(): User {
  return new User({
    id: USER_ID,
    email: 'test@example.com',
    emailVerified: true,
    passwordHash: 'hashed',
    role: UserRole.ADMIN,
    orgId: ORG_ID,
    name: 'Test User',
    hasAcceptedMarketing: false,
  });
}

function makeOrg(): Org {
  return new Org({
    id: ORG_ID,
    name: 'Test Org',
  });
}

function makeSeatBasedPayload(): SeatBasedSubscriptionEventData {
  return {
    id: SUB_ID,
    orgId: ORG_ID,
    type: SubscriptionType.SEAT_BASED,
    cancelledAt: null,
    endsAt: new Date('2025-12-31T23:00:00Z'),
    startsAt: new Date('2025-01-01T00:00:00Z'),
    createdAt: new Date('2025-01-01T00:00:00Z'),
    updatedAt: new Date('2025-01-02T00:00:00Z'),
    noOfSeats: 10,
    pricePerSeat: 25,
    renewalCycle: RenewalCycle.MONTHLY,
    renewalCycleAnchor: new Date('2025-01-01T00:00:00Z'),
  };
}

describe('WebhookDispatchListener', () => {
  let listener: WebhookDispatchListener;
  let sendWebhookUseCase: jest.Mocked<SendWebhookUseCase>;
  let findUserByIdUseCase: jest.Mocked<FindUserByIdUseCase>;
  let findOrgByIdUseCase: jest.Mocked<FindOrgByIdUseCase>;
  let configService: jest.Mocked<ConfigService>;

  beforeEach(() => {
    sendWebhookUseCase = {
      execute: jest.fn().mockResolvedValue(undefined),
      executeOrThrow: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<SendWebhookUseCase>;
    findUserByIdUseCase = {
      execute: jest.fn().mockResolvedValue(makeUser()),
    } as unknown as jest.Mocked<FindUserByIdUseCase>;
    findOrgByIdUseCase = {
      execute: jest.fn().mockResolvedValue(makeOrg()),
    } as unknown as jest.Mocked<FindOrgByIdUseCase>;
    configService = {
      get: jest.fn().mockReturnValue('https://connect.example.com/webhooks'),
    } as unknown as jest.Mocked<ConfigService>;

    listener = new WebhookDispatchListener(
      sendWebhookUseCase,
      findUserByIdUseCase,
      findOrgByIdUseCase,
      configService,
      new WebhookDeliverySequencer(),
    );
  });

  it('still sends unrelated user events while billing events are deferred', async () => {
    await runWithDeferredWebhookDelivery(
      [new SubscriptionCreatedEvent(ORG_ID, makeSeatBasedPayload())],
      () =>
        listener.handleUserUpdated(
          new UserUpdatedEvent(USER_ID, ORG_ID, makeUser()),
        ),
    );
    expect(sendWebhookUseCase.execute).toHaveBeenCalledTimes(1);
  });
  it('leaves billing HTTP delivery to the outbox while applying local effects', async () => {
    const event = new SubscriptionCreatedEvent(ORG_ID, makeSeatBasedPayload());
    await runWithDeferredWebhookDelivery([event], () =>
      listener.handleSubscriptionCreated(event),
    );
    expect(sendWebhookUseCase.execute).not.toHaveBeenCalled();
  });
  it('still sends a different billing event that was not queued in this context', async () => {
    const queued = new SubscriptionCreatedEvent(ORG_ID, makeSeatBasedPayload());
    const immediate = new SubscriptionCreatedEvent(
      ORG_ID,
      makeSeatBasedPayload(),
    );
    await runWithDeferredWebhookDelivery([queued], () =>
      listener.handleSubscriptionCreated(immediate),
    );
    expect(sendWebhookUseCase.execute).toHaveBeenCalledTimes(1);
  });
  it('preserves mapping failures inside the transaction when HTTP is deferred', async () => {
    const payload = { ...makeSeatBasedPayload(), startsAt: new Date(NaN) };
    const event = new SubscriptionCreatedEvent(ORG_ID, payload);
    await expect(
      runWithDeferredWebhookDelivery([event], () =>
        listener.handleSubscriptionCreated(event),
      ),
    ).rejects.toThrow(RangeError);
    expect(sendWebhookUseCase.execute).not.toHaveBeenCalled();
  });
  describe('handleUserCreated', () => {
    it('propagates expiry delivery failure and keeps a stable event id on retry', async () => {
      const event = new SubscriptionExpiredEvent(
        ORG_ID,
        makeSeatBasedPayload(),
      );
      sendWebhookUseCase.execute.mockRejectedValueOnce(
        new Error('receiver down'),
      );
      await expect(listener.handleSubscriptionExpired(event)).rejects.toThrow(
        'receiver down',
      );
      await listener.handleSubscriptionExpired(event);
      const commands = sendWebhookUseCase.execute.mock.calls.map(
        ([command]) => command,
      );
      expect(commands.map(({ event: webhook }) => webhook.id)).toEqual([
        SUB_ID,
        SUB_ID,
      ]);
      expect(commands.every((command) => command.propagateFailure)).toBe(true);
    });

    it('exposes expiry failures through the registered Nest event handler', async () => {
      const module = await Test.createTestingModule({
        imports: [EventEmitterModule.forRoot()],
        providers: [{ provide: WebhookDispatchListener, useValue: listener }],
      }).compile();
      await module.init();
      try {
        sendWebhookUseCase.execute.mockRejectedValueOnce(
          new Error('receiver down'),
        );
        await expect(
          module
            .get(EventEmitter2)
            .emitAsync(
              SubscriptionExpiredEvent.EVENT_NAME,
              new SubscriptionExpiredEvent(ORG_ID, makeSeatBasedPayload()),
            ),
        ).rejects.toThrow('receiver down');
      } finally {
        await module.close();
      }
    });

    it('should dispatch UserCreatedWebhookEvent enriched with orgName', async () => {
      const user = makeUser();
      await listener.handleUserCreated(
        new UserCreatedEvent(USER_ID, ORG_ID, user),
      );

      expect(sendWebhookUseCase.execute).toHaveBeenCalledTimes(1);
      const command = sendWebhookUseCase.execute.mock.calls[0][0];
      expect(command.event.eventType).toBe(WebhookEventType.USER_CREATED);
      expect(command.event.data).toEqual(
        expect.objectContaining({
          email: 'test@example.com',
          orgId: ORG_ID,
          orgName: 'Test Org',
        }),
      );
    });

    it('should dispatch without orgName when the org lookup fails', async () => {
      findOrgByIdUseCase.execute.mockRejectedValueOnce(
        new Error('org lookup failed'),
      );

      await listener.handleUserCreated(
        new UserCreatedEvent(USER_ID, ORG_ID, makeUser()),
      );

      expect(sendWebhookUseCase.execute).toHaveBeenCalledTimes(1);
      const command = sendWebhookUseCase.execute.mock.calls[0][0];
      expect(command.event.eventType).toBe(WebhookEventType.USER_CREATED);
      expect(
        (command.event.data as { orgName?: string }).orgName,
      ).toBeUndefined();
    });

    it('should skip the org lookup when no webhook receiver is configured', async () => {
      configService.get.mockReturnValue(undefined);

      await listener.handleUserCreated(
        new UserCreatedEvent(USER_ID, ORG_ID, makeUser()),
      );

      expect(findOrgByIdUseCase.execute).not.toHaveBeenCalled();
      expect(sendWebhookUseCase.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('handleInviteCreated', () => {
    it('dispatches an invited user without triggering user onboarding', async () => {
      const invite = new Invite({
        id: INVITE_ID,
        email: 'invited.user@stadt.example',
        orgId: ORG_ID,
        role: UserRole.USER,
        expiresAt: new Date('2026-10-02T12:00:00.000Z'),
      });

      await listener.handleInviteCreated(new InviteCreatedEvent(invite));

      expect(sendWebhookUseCase.execute).toHaveBeenCalledTimes(1);
      const command = sendWebhookUseCase.execute.mock.calls[0][0];
      expect(command.event.eventType).toBe(WebhookEventType.USER_INVITED);
      expect(command.event.data).toEqual({
        id: INVITE_ID,
        email: 'invited.user@stadt.example',
        orgId: ORG_ID,
        name: 'invited.user@stadt.example',
      });
      expect(findOrgByIdUseCase.execute).not.toHaveBeenCalled();
    });
  });

  describe('handleUserUpdated', () => {
    it('should dispatch UserUpdatedWebhookEvent', async () => {
      const user = makeUser();
      await listener.handleUserUpdated(
        new UserUpdatedEvent(USER_ID, ORG_ID, user),
      );

      expect(sendWebhookUseCase.execute).toHaveBeenCalledTimes(1);
      const command = sendWebhookUseCase.execute.mock.calls[0][0];
      expect(command.event.eventType).toBe(WebhookEventType.USER_UPDATED);
    });
  });

  describe('handleUserDeleted', () => {
    it('should dispatch UserDeletedWebhookEvent with id, email and orgId', async () => {
      await listener.handleUserDeleted(
        new UserDeletedEvent(USER_ID, ORG_ID, 'test@example.com'),
      );

      expect(sendWebhookUseCase.execute).toHaveBeenCalledTimes(1);
      const command = sendWebhookUseCase.execute.mock.calls[0][0];
      expect(command.event.eventType).toBe(WebhookEventType.USER_DELETED);
      expect(command.event.data).toEqual({
        id: USER_ID,
        email: 'test@example.com',
        orgId: ORG_ID,
      });
    });
  });

  describe('handleAcademyProgressUpdated', () => {
    const confirmedAt = new Date('2026-04-02T09:30:00.000Z');

    it('should dispatch academy progress enriched with the user identity', async () => {
      await listener.handleAcademyProgressUpdated(
        new AcademyProgressUpdatedEvent(USER_ID, confirmedAt),
      );

      expect(sendWebhookUseCase.execute).toHaveBeenCalledTimes(1);
      const command = sendWebhookUseCase.execute.mock.calls[0][0];
      expect(command.event.eventType).toBe(
        WebhookEventType.ACADEMY_PROGRESS_UPDATED,
      );
      expect(command.event.data).toEqual({
        userId: USER_ID,
        orgId: ORG_ID,
        userEmail: 'test@example.com',
        userName: 'Test User',
        started: true,
        participationConfirmedAt: '2026-04-02T09:30:00.000Z',
      });
    });

    it('should dispatch a start that has no participation confirmation', async () => {
      await listener.handleAcademyProgressUpdated(
        new AcademyProgressUpdatedEvent(USER_ID, null),
      );

      const command = sendWebhookUseCase.execute.mock.calls[0][0];
      expect(command.event.data).toEqual(
        expect.objectContaining({
          started: true,
          participationConfirmedAt: null,
        }),
      );
    });

    it('should skip academy progress when no webhook receiver is configured', async () => {
      configService.get.mockReturnValue(undefined);

      await listener.handleAcademyProgressUpdated(
        new AcademyProgressUpdatedEvent(USER_ID, confirmedAt),
      );

      expect(findUserByIdUseCase.execute).not.toHaveBeenCalled();
      expect(sendWebhookUseCase.execute).not.toHaveBeenCalled();
    });

    it('should skip academy progress when the user lookup fails', async () => {
      findUserByIdUseCase.execute.mockRejectedValue(
        new Error('User not found'),
      );

      await listener.handleAcademyProgressUpdated(
        new AcademyProgressUpdatedEvent(USER_ID, confirmedAt),
      );

      expect(sendWebhookUseCase.execute).not.toHaveBeenCalled();
    });
  });

  describe('handleOnboardingUpdated', () => {
    it('should dispatch onboarding progress enriched with the user identity', async () => {
      await listener.handleOnboardingUpdated(
        new OnboardingUpdatedEvent(
          USER_ID,
          ['sendFirstMessage'],
          ['sendFirstMessage', 'uploadDocument'],
          false,
          true,
        ),
      );

      expect(sendWebhookUseCase.execute).toHaveBeenCalledTimes(1);
      const command = sendWebhookUseCase.execute.mock.calls[0][0];
      expect(command.event.eventType).toBe(WebhookEventType.ONBOARDING_UPDATED);
      expect(command.event.data).toEqual({
        userId: USER_ID,
        orgId: ORG_ID,
        userEmail: 'test@example.com',
        userName: 'Test User',
        userRole: UserRole.ADMIN,
        previousCompletedStepIds: ['sendFirstMessage'],
        completedStepIds: ['sendFirstMessage', 'uploadDocument'],
        previousHidden: false,
        hidden: true,
      });
    });

    it('should skip onboarding progress when no webhook receiver is configured', async () => {
      configService.get.mockReturnValue(undefined);

      await listener.handleOnboardingUpdated(
        new OnboardingUpdatedEvent(USER_ID, [], [], false, false),
      );

      expect(findUserByIdUseCase.execute).not.toHaveBeenCalled();
      expect(sendWebhookUseCase.execute).not.toHaveBeenCalled();
    });
  });

  describe('handleOrgCreated', () => {
    it('should dispatch OrgCreatedWebhookEvent with the organization wire payload', async () => {
      const org = makeOrg();
      await listener.handleOrgCreated(new OrgCreatedEvent(ORG_ID, org));

      expect(sendWebhookUseCase.execute).toHaveBeenCalledTimes(1);
      const command = sendWebhookUseCase.execute.mock.calls[0][0];
      expect(command.event.eventType).toBe(WebhookEventType.ORG_CREATED);
      expect(command.event.data).toMatchObject({
        id: org.id,
        name: org.name,
        createdAt: org.createdAt.toISOString(),
        updatedAt: org.updatedAt.toISOString(),
      });
      // No userEmail / userName leaked from the previous payload shape.
      expect(command.event.data).not.toHaveProperty('userEmail');
      expect(command.event.data).not.toHaveProperty('userName');
    });
  });

  it.each([10000, 0])(
    'dispatches monthly credit updates including %s credits',
    async (monthlyCredits) => {
      const base = makeSeatBasedPayload();
      await listener.handleSubscriptionMonthlyCreditsUpdated(
        new SubscriptionMonthlyCreditsUpdatedEvent(ORG_ID, {
          ...base,
          type: SubscriptionType.USAGE_BASED,
          monthlyCredits,
        }),
      );
      expect(sendWebhookUseCase.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          event: expect.objectContaining({
            eventType: 'subscription.monthly_credits_updated',
            data: expect.objectContaining({
              orgId: ORG_ID,
              type: 'USAGE_BASED',
              monthlyCredits,
              startsAt: base.startsAt.toISOString(),
            }),
          }),
        }),
      );
    },
  );

  describe('handleSubscriptionCreated', () => {
    it('should dispatch SubscriptionCreatedWebhookEvent with mapped payload', async () => {
      await listener.handleSubscriptionCreated(
        new SubscriptionCreatedEvent(ORG_ID, makeSeatBasedPayload()),
      );

      expect(sendWebhookUseCase.execute).toHaveBeenCalledTimes(1);
      const command = sendWebhookUseCase.execute.mock.calls[0][0];
      expect(command.event.eventType).toBe(
        WebhookEventType.SUBSCRIPTION_CREATED,
      );
      expect(command.event.data).toEqual(
        expect.objectContaining({
          type: 'SEAT_BASED',
          startsAt: '2025-01-01T00:00:00.000Z',
          createdAt: '2025-01-01T00:00:00.000Z',
        }),
      );
    });
  });

  describe('handleSubscriptionCancelled', () => {
    it('should dispatch SubscriptionCancelledWebhookEvent', async () => {
      await listener.handleSubscriptionCancelled(
        new SubscriptionCancelledEvent(ORG_ID, makeSeatBasedPayload()),
      );

      expect(sendWebhookUseCase.execute).toHaveBeenCalledTimes(1);
      const command = sendWebhookUseCase.execute.mock.calls[0][0];
      expect(command.event.eventType).toBe(
        WebhookEventType.SUBSCRIPTION_CANCELLED,
      );
    });
  });

  describe('handleSubscriptionExpired', () => {
    it('should dispatch SubscriptionExpiredWebhookEvent with the access end', async () => {
      await listener.handleSubscriptionExpired(
        new SubscriptionExpiredEvent(ORG_ID, makeSeatBasedPayload()),
      );

      expect(sendWebhookUseCase.execute).toHaveBeenCalledTimes(1);
      const command = sendWebhookUseCase.execute.mock.calls[0][0];
      expect(command.event.eventType).toBe(
        WebhookEventType.SUBSCRIPTION_EXPIRED,
      );
      expect(command.event.data).toEqual(
        expect.objectContaining({
          cancelledAt: null,
          endsAt: '2025-12-31T23:00:00.000Z',
        }),
      );
    });
  });

  describe('subscription lifecycle ordering', () => {
    it('waits for cancellation delivery before dispatching replacement creation', async () => {
      let finishCancellation = (): void => undefined;
      const cancellationDelivery = new Promise<void>((resolve) => {
        finishCancellation = resolve;
      });
      sendWebhookUseCase.execute.mockImplementation((command) =>
        command.event.eventType === WebhookEventType.SUBSCRIPTION_CANCELLED
          ? cancellationDelivery
          : Promise.resolve(),
      );

      const cancellation = listener.handleSubscriptionCancelled(
        new SubscriptionCancelledEvent(ORG_ID, makeSeatBasedPayload()),
      );
      const creation = listener.handleSubscriptionCreated(
        new SubscriptionCreatedEvent(ORG_ID, makeSeatBasedPayload()),
      );
      await new Promise<void>((resolve) => setImmediate(resolve));

      expect(
        sendWebhookUseCase.execute.mock.calls.map(
          ([command]) => command.event.eventType,
        ),
      ).toEqual([WebhookEventType.SUBSCRIPTION_CANCELLED]);

      finishCancellation();
      await Promise.all([cancellation, creation]);

      expect(
        sendWebhookUseCase.execute.mock.calls.map(
          ([command]) => command.event.eventType,
        ),
      ).toEqual([
        WebhookEventType.SUBSCRIPTION_CANCELLED,
        WebhookEventType.SUBSCRIPTION_CREATED,
      ]);
    });
  });

  describe('handleSubscriptionUncancelled', () => {
    it('should dispatch SubscriptionUncancelledWebhookEvent', async () => {
      await listener.handleSubscriptionUncancelled(
        new SubscriptionUncancelledEvent(ORG_ID, makeSeatBasedPayload()),
      );

      expect(sendWebhookUseCase.execute).toHaveBeenCalledTimes(1);
      const command = sendWebhookUseCase.execute.mock.calls[0][0];
      expect(command.event.eventType).toBe(
        WebhookEventType.SUBSCRIPTION_UNCANCELLED,
      );
    });
  });

  describe('handleSubscriptionSeatsUpdated', () => {
    it('should dispatch SubscriptionSeatsUpdatedWebhookEvent', async () => {
      await listener.handleSubscriptionSeatsUpdated(
        new SubscriptionSeatsUpdatedEvent(ORG_ID, makeSeatBasedPayload()),
      );

      expect(sendWebhookUseCase.execute).toHaveBeenCalledTimes(1);
      const command = sendWebhookUseCase.execute.mock.calls[0][0];
      expect(command.event.eventType).toBe(
        WebhookEventType.SUBSCRIPTION_SEATS_UPDATED,
      );
    });
  });

  describe('handleSubscriptionBillingInfoUpdated', () => {
    it('should dispatch SubscriptionBillingInfoUpdatedWebhookEvent with mapped payload', async () => {
      await listener.handleSubscriptionBillingInfoUpdated(
        new SubscriptionBillingInfoUpdatedEvent(ORG_ID, {
          companyName: 'Acme',
          street: 'Main St',
          houseNumber: '1',
          postalCode: '12345',
          city: 'Berlin',
          country: 'DE',
          vatNumber: 'DE123456789',
          subText: 'Dept. Finance',
          orgId: ORG_ID,
          subscriptionId: SUB_ID,
        }),
      );

      expect(sendWebhookUseCase.execute).toHaveBeenCalledTimes(1);
      const command = sendWebhookUseCase.execute.mock.calls[0][0];
      expect(command.event.eventType).toBe(
        WebhookEventType.SUBSCRIPTION_BILLING_INFO_UPDATED,
      );
      expect(command.event.data).toEqual({
        companyName: 'Acme',
        street: 'Main St',
        houseNumber: '1',
        postalCode: '12345',
        city: 'Berlin',
        country: 'DE',
        vatNumber: 'DE123456789',
        subText: 'Dept. Finance',
        orgId: ORG_ID,
        subscriptionId: SUB_ID,
      });
    });
  });

  describe('handleUsageCollected', () => {
    function makeUsage(
      attribution: Attribution = Attribution.user(USER_ID),
      modelName = 'gpt-4o-mini',
      consumption: Consumption = new TokenConsumption({
        providerModel: new ProviderModel(ModelProvider.OPENAI, modelName),
        inputTokens: 100,
        outputTokens: 50,
        rate: new TokenRate(8, 8),
      }),
    ): Usage {
      return new Usage({
        id: '00000000-0000-0000-0000-000000000099',
        organizationId: ORG_ID,
        attribution,
        category: UsageCategory.CHAT,
        consumption,
        charge: new Charge(0.0012, 0.12),
        requestId: '00000000-0000-0000-0000-0000000000bb',
        createdAt: new Date('2026-04-07T12:00:00.000Z'),
      });
    }

    it('should dispatch UsageCollectedWebhookEvent with the model name and ISO createdAt, without a catalog modelId', async () => {
      const usage = makeUsage();

      await listener.handleUsageCollected(new UsageCollectedEvent(usage));

      expect(sendWebhookUseCase.execute).toHaveBeenCalledTimes(1);
      const command = sendWebhookUseCase.execute.mock.calls[0][0];
      expect(command.event.eventType).toBe(WebhookEventType.USAGE_COLLECTED);
      expect(command.event.data).toEqual(
        expect.objectContaining({
          id: usage.id,
          userId: USER_ID,
          organizationId: ORG_ID,
          category: 'chat',
          consumptionKind: 'tokens',
          quantity: 150,
          unit: 'tokens',
          modelName: 'gpt-4o-mini',
          provider: ModelProvider.OPENAI,
          inputTokens: 100,
          outputTokens: 50,
          totalTokens: 150,
          cost: 0.0012,
          creditsConsumed: 0.12,
          requestId: usage.requestId,
          createdAt: '2026-04-07T12:00:00.000Z',
        }),
      );
      expect(
        (command.event.data as UsageCollectedWebhookPayload).apiKeyId,
      ).toBeUndefined();
      expect(command.event.data).not.toHaveProperty('modelId');
    });

    it.each([
      [ModelMode.AUTO, 'auto'],
      [ModelMode.MAX, 'max'],
      [null, null],
    ])(
      'should send the run mode %p so Connect can tell auto, max and user-picked models apart',
      async (mode, expected) => {
        await listener.handleUsageCollected(
          new UsageCollectedEvent(makeUsage(), mode),
        );

        const command = sendWebhookUseCase.execute.mock.calls[0][0];
        const data = command.event.data as UsageCollectedWebhookPayload;
        expect(data).toHaveProperty('mode', expected);
      },
    );

    it('should omit mode when no chat model was selected', async () => {
      await listener.handleUsageCollected(
        new UsageCollectedEvent(
          makeUsage(Attribution.user(USER_ID), 'gpt-image-1'),
        ),
      );

      const command = sendWebhookUseCase.execute.mock.calls[0][0];
      expect(command.event.data).not.toHaveProperty('mode');
    });

    it('should enrich the payload with user email and name', async () => {
      await listener.handleUsageCollected(new UsageCollectedEvent(makeUsage()));

      const command = sendWebhookUseCase.execute.mock.calls[0][0];
      expect(command.event.data).toEqual(
        expect.objectContaining({
          userEmail: 'test@example.com',
          userName: 'Test User',
        }),
      );
    });

    it('should dispatch API key identity without a user lookup', async () => {
      await listener.handleUsageCollected(
        new UsageCollectedEvent(makeUsage(Attribution.apiKey(API_KEY_ID))),
      );

      expect(findUserByIdUseCase.execute).not.toHaveBeenCalled();
      expect(sendWebhookUseCase.execute).toHaveBeenCalledTimes(1);
      const command = sendWebhookUseCase.execute.mock.calls[0][0];
      const data = command.event.data as UsageCollectedWebhookPayload;
      expect(data.userId).toBeNull();
      expect(data.apiKeyId).toBe(API_KEY_ID);
      expect(data.userEmail).toBeUndefined();
      expect(data.userName).toBeUndefined();
    });

    it('should dispatch organization usage without a user or API key', async () => {
      await listener.handleUsageCollected(
        new UsageCollectedEvent(makeUsage(Attribution.organization())),
      );

      expect(findUserByIdUseCase.execute).not.toHaveBeenCalled();
      const command = sendWebhookUseCase.execute.mock.calls[0][0];
      const data = command.event.data as UsageCollectedWebhookPayload;
      expect(data.userId).toBeNull();
      expect(data).not.toHaveProperty('apiKeyId');
    });

    it('should send token counts only for token consumption', async () => {
      await listener.handleUsageCollected(
        new UsageCollectedEvent(
          makeUsage(
            Attribution.user(USER_ID),
            'voxtral-mini-latest',
            new AudioConsumption({
              providerModel: new ProviderModel(
                ModelProvider.MISTRAL,
                'voxtral-mini-latest',
              ),
              seconds: 92.5,
              eurPerMinute: null,
            }),
          ),
        ),
      );

      const command = sendWebhookUseCase.execute.mock.calls[0][0];
      const data = command.event.data as UsageCollectedWebhookPayload;
      expect(data).toMatchObject({
        consumptionKind: 'audio',
        quantity: 92.5,
        unit: 'seconds',
      });
      expect(data).not.toHaveProperty('inputTokens');
      expect(data).not.toHaveProperty('outputTokens');
      expect(data).not.toHaveProperty('totalTokens');
    });

    it('should dispatch unenriched when the user lookup fails', async () => {
      findUserByIdUseCase.execute.mockRejectedValue(
        new Error('User not found'),
      );

      await listener.handleUsageCollected(new UsageCollectedEvent(makeUsage()));

      expect(sendWebhookUseCase.execute).toHaveBeenCalledTimes(1);
      const command = sendWebhookUseCase.execute.mock.calls[0][0];
      const data = command.event.data as UsageCollectedWebhookPayload;
      expect(data.userEmail).toBeUndefined();
      expect(data.userName).toBeUndefined();
    });

    it('should skip the user lookup when no webhook url is configured', async () => {
      configService.get.mockReturnValue(undefined);

      await listener.handleUsageCollected(new UsageCollectedEvent(makeUsage()));

      expect(findUserByIdUseCase.execute).not.toHaveBeenCalled();
      expect(sendWebhookUseCase.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('handleMonthlyCreditsSnapshot', () => {
    it('configures delivery errors to escape the event emitter', () => {
      const metadata = Reflect.getMetadata(
        EVENT_LISTENER_METADATA,
        WebhookDispatchListener.prototype.handleMonthlyCreditsSnapshot,
      ) as unknown;

      expect(metadata).toEqual([
        {
          event: MonthlyCreditsSnapshotEvent.EVENT_NAME,
          options: { suppressErrors: false },
        },
      ]);
    });

    it('dispatches the organization total and closed UTC period', async () => {
      await listener.handleMonthlyCreditsSnapshot(
        new MonthlyCreditsSnapshotEvent({
          organizationId: ORG_ID,
          periodStart: new Date('2026-10-01T00:00:00.000Z'),
          periodEnd: new Date('2026-11-01T00:00:00.000Z'),
          creditsConsumed: 1250,
        }),
      );

      const command = sendWebhookUseCase.executeOrThrow.mock.calls[0][0];
      expect(command.event.eventType).toBe(
        WebhookEventType.USAGE_MONTHLY_CREDITS_SNAPSHOT,
      );
      expect(command.event.data).toEqual({
        organizationId: ORG_ID,
        periodStart: '2026-10-01T00:00:00.000Z',
        periodEnd: '2026-11-01T00:00:00.000Z',
        creditsConsumed: 1250,
      });
    });
  });

  describe('product usage events', () => {
    it('should dispatch skill usage with user identity', async () => {
      await listener.handleSkillUsed(
        new SkillUsedEvent(USER_ID, ORG_ID, SKILL_ID, 'Legal Research'),
      );

      const command = sendWebhookUseCase.execute.mock.calls[0][0];
      expect(command.event.eventType).toBe(WebhookEventType.SKILL_USED);
      expect(command.event.data).toEqual({
        userId: USER_ID,
        orgId: ORG_ID,
        skillId: SKILL_ID,
        skillName: 'Legal Research',
        userEmail: 'test@example.com',
        userName: 'Test User',
      });
    });

    it('should dispatch marketplace skill installs', async () => {
      await listener.handleMarketplaceSkillInstalled(
        new MarketplaceSkillInstalledEvent(USER_ID, ORG_ID, 'legal-research'),
      );

      const command = sendWebhookUseCase.execute.mock.calls[0][0];
      expect(command.event.eventType).toBe(WebhookEventType.SKILL_INSTALLED);
      expect(command.event.data).toEqual(
        expect.objectContaining({ identifier: 'legal-research' }),
      );
    });

    it('should dispatch MCP integration usage with user identity', async () => {
      await listener.handleToolUsed(
        new ToolUsedEvent(
          USER_ID,
          ORG_ID,
          'search_council_sessions',
          INTEGRATION_ID,
          'Council Data',
        ),
      );

      const command = sendWebhookUseCase.execute.mock.calls[0][0];
      expect(command.event.eventType).toBe(WebhookEventType.INTEGRATION_USED);
      expect(command.event.data).toEqual(
        expect.objectContaining({
          integrationId: INTEGRATION_ID,
          integrationName: 'Council Data',
        }),
      );
    });

    it('should ignore non-integration tool usage', async () => {
      await listener.handleToolUsed(
        new ToolUsedEvent(USER_ID, ORG_ID, 'internet_search'),
      );

      expect(sendWebhookUseCase.execute).not.toHaveBeenCalled();
    });

    it('should dispatch marketplace integration installs', async () => {
      await listener.handleMarketplaceIntegrationInstalled(
        new MarketplaceIntegrationInstalledEvent(
          USER_ID,
          ORG_ID,
          'council-data',
        ),
      );

      const command = sendWebhookUseCase.execute.mock.calls[0][0];
      expect(command.event.eventType).toBe(
        WebhookEventType.INTEGRATION_INSTALLED,
      );
      expect(command.event.data).toEqual(
        expect.objectContaining({ identifier: 'council-data' }),
      );
    });
  });

  describe('handleUserMessageCreated', () => {
    function makeEvent(): UserMessageCreatedEvent {
      return new UserMessageCreatedEvent(
        USER_ID,
        ORG_ID,
        THREAD_ID,
        MESSAGE_ID,
      );
    }

    it('should dispatch ChatSentWebhookEvent enriched with user email and name', async () => {
      await listener.handleUserMessageCreated(makeEvent());

      expect(sendWebhookUseCase.execute).toHaveBeenCalledTimes(1);
      const command = sendWebhookUseCase.execute.mock.calls[0][0];
      expect(command.event.eventType).toBe(WebhookEventType.CHAT_SENT);
      expect(command.event.data).toEqual({
        userId: USER_ID,
        orgId: ORG_ID,
        threadId: THREAD_ID,
        messageId: MESSAGE_ID,
        userEmail: 'test@example.com',
        userName: 'Test User',
      });
    });

    it('should skip dispatch and user lookup when no webhook url is configured', async () => {
      configService.get.mockReturnValue(undefined);

      await listener.handleUserMessageCreated(makeEvent());

      expect(findUserByIdUseCase.execute).not.toHaveBeenCalled();
      expect(sendWebhookUseCase.execute).not.toHaveBeenCalled();
    });

    it('should skip dispatch when the user lookup fails', async () => {
      findUserByIdUseCase.execute.mockRejectedValue(
        new Error('User not found'),
      );

      await listener.handleUserMessageCreated(makeEvent());

      expect(sendWebhookUseCase.execute).not.toHaveBeenCalled();
    });
  });

  describe('handleAddonActivated', () => {
    it('should dispatch AddonActivatedWebhookEvent with org, addon type, and actor', async () => {
      await listener.handleAddonActivated(
        new AddonActivatedEvent(ORG_ID, AddonType.AYUNIS_CORE_ACADEMY, USER_ID),
      );

      expect(sendWebhookUseCase.execute).toHaveBeenCalledTimes(1);
      const command = sendWebhookUseCase.execute.mock.calls[0][0];
      expect(command.event.eventType).toBe(WebhookEventType.ADDON_ACTIVATED);
      expect(command.event.data).toEqual({
        orgId: ORG_ID,
        addonType: AddonType.AYUNIS_CORE_ACADEMY,
        actorUserId: USER_ID,
      });
    });
  });

  describe('handleAddonDeactivated', () => {
    it('should dispatch AddonDeactivatedWebhookEvent with org, addon type, and actor', async () => {
      await listener.handleAddonDeactivated(
        new AddonDeactivatedEvent(
          ORG_ID,
          AddonType.AYUNIS_CORE_ACADEMY,
          USER_ID,
        ),
      );

      expect(sendWebhookUseCase.execute).toHaveBeenCalledTimes(1);
      const command = sendWebhookUseCase.execute.mock.calls[0][0];
      expect(command.event.eventType).toBe(WebhookEventType.ADDON_DEACTIVATED);
      expect(command.event.data).toEqual({
        orgId: ORG_ID,
        addonType: AddonType.AYUNIS_CORE_ACADEMY,
        actorUserId: USER_ID,
      });
    });
  });

  describe('error handling', () => {
    it('propagates monthly snapshot delivery failures to the reconciliation monitor', async () => {
      sendWebhookUseCase.executeOrThrow.mockRejectedValue(
        new Error('Network failure'),
      );

      await expect(
        listener.handleMonthlyCreditsSnapshot(
          new MonthlyCreditsSnapshotEvent({
            organizationId: ORG_ID,
            periodStart: new Date('2026-09-01T00:00:00.000Z'),
            periodEnd: new Date('2026-10-01T00:00:00.000Z'),
            creditsConsumed: 100,
          }),
        ),
      ).rejects.toThrow('Network failure');
    });

    it('should not throw when SendWebhookUseCase fails', async () => {
      sendWebhookUseCase.execute.mockRejectedValue(
        new Error('Network failure'),
      );

      await expect(
        listener.handleUserDeleted(
          new UserDeletedEvent(USER_ID, ORG_ID, 'test@example.com'),
        ),
      ).resolves.toBeUndefined();
    });
  });
});
