import type { UsageCollectedPayload as UsageCollectedWebhookPayload } from '@ayunis-core/connect-sdk/contracts';
import type { ModelMode } from 'src/domain/models/domain/value-objects/model-mode.enum';
import { TokenConsumption } from 'src/domain/usage/domain/consumptions/token-consumption';
import type { Usage } from 'src/domain/usage/domain/usage.entity';
import type { Consumption } from 'src/domain/usage/domain/consumptions/consumption';
import {
  ApiKeyAttribution,
  type Attribution,
  UserAttribution,
} from 'src/domain/usage/domain/value-objects/attribution';
import type { User } from 'src/iam/users/domain/user.entity';
import { WebhookEvent } from 'src/integrations/webhooks/domain/webhook-event.entity';
import { WebhookEventType } from 'src/integrations/webhooks/domain/value-objects/webhook-event-type.enum';

export type { UsageCollectedPayload as UsageCollectedWebhookPayload } from '@ayunis-core/connect-sdk/contracts';

export class UsageCollectedWebhookEvent extends WebhookEvent<
  typeof WebhookEventType.USAGE_COLLECTED
> {
  readonly eventType = WebhookEventType.USAGE_COLLECTED;
  readonly data: UsageCollectedWebhookPayload;
  readonly timestamp: Date;

  constructor(usage: Usage, user?: User | null, mode?: ModelMode | null) {
    super();
    const { consumption } = usage;
    this.data = {
      id: usage.id,
      ...principalFields(usage.attribution),
      organizationId: usage.organizationId,
      category: usage.category,
      consumptionKind: consumption.kind,
      quantity: consumption.quantity,
      unit: consumption.unit,
      modelName: consumption.providerModel.modelName,
      provider: consumption.providerModel.provider,
      ...tokenFields(consumption),
      cost: usage.charge?.eur,
      creditsConsumed: usage.charge?.credits ?? undefined,
      ...(mode !== undefined ? { mode } : {}),
      requestId: usage.requestId,
      createdAt: usage.createdAt.toISOString(),
      userEmail: user?.email,
      userName: user?.name,
    };
    this.timestamp = new Date();
  }
}

function principalFields(
  attribution: Attribution,
): Pick<UsageCollectedWebhookPayload, 'userId' | 'apiKeyId'> {
  if (attribution instanceof UserAttribution) {
    return { userId: attribution.userId };
  }
  if (attribution instanceof ApiKeyAttribution && attribution.apiKeyId) {
    return { userId: null, apiKeyId: attribution.apiKeyId };
  }
  return { userId: null };
}

function tokenFields(
  consumption: Consumption,
): Pick<
  UsageCollectedWebhookPayload,
  'inputTokens' | 'outputTokens' | 'totalTokens'
> {
  if (!(consumption instanceof TokenConsumption)) return {};
  return {
    inputTokens: consumption.inputTokens,
    outputTokens: consumption.outputTokens,
    totalTokens: consumption.totalTokens,
  };
}
