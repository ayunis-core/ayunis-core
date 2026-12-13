import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { randomUUID } from 'crypto';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { CollectUsageCommand } from './collect-usage.command';
import { Usage } from 'src/domain/usage/domain/usage.entity';
import { Charge } from 'src/domain/usage/domain/value-objects/charge';
import {
  ApiKeyAttribution,
  UserAttribution,
} from 'src/domain/usage/domain/value-objects/attribution';
import { UsageRepository } from 'src/domain/usage/application/ports/usage.repository.port';
import {
  InvalidUsageDataError,
  UsageCollectionFailedError,
  UnexpectedUsageError,
} from 'src/domain/usage/application/usage.errors';
import { UsageCollectedEvent } from 'src/domain/usage/application/events/usage-collected.event';
import { GetOrgCreditsPerEuroUseCase } from 'src/iam/credit-rates/application/use-cases/get-org-credits-per-euro/get-org-credits-per-euro.use-case';
import { GetOrgCreditsPerEuroQuery } from 'src/iam/credit-rates/application/use-cases/get-org-credits-per-euro/get-org-credits-per-euro.query';

@Injectable()
export class CollectUsageUseCase {
  private readonly logger = new Logger(CollectUsageUseCase.name);

  constructor(
    private readonly usageRepository: UsageRepository,
    private readonly getOrgCreditsPerEuroUseCase: GetOrgCreditsPerEuroUseCase,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  @HandleUnexpectedErrors(UnexpectedUsageError)
  async execute(command: CollectUsageCommand): Promise<Usage> {
    this.logger.log(describe(command), 'Collecting usage');
    this.validate(command);

    const cost = command.consumption.cost();
    const creditsPerEuro =
      cost === null
        ? null
        : await this.getOrgCreditsPerEuroUseCase.execute(
            new GetOrgCreditsPerEuroQuery(command.organizationId),
          );
    const usage = new Usage({
      organizationId: command.organizationId,
      attribution: command.attribution,
      category: command.category,
      consumption: command.consumption,
      charge: Charge.of(cost, creditsPerEuro),
      requestId: command.requestId ?? randomUUID(),
    });
    await this.usageRepository.save(usage);
    this.emitUsageCollected(usage, command);
    this.logger.log(
      { ...describe(command), usageId: usage.id, cost },
      'Usage collected',
    );
    return usage;
  }

  private validate(command: CollectUsageCommand): void {
    const { attribution } = command;
    const unidentified =
      (attribution instanceof UserAttribution && !attribution.userId) ||
      (attribution instanceof ApiKeyAttribution && !attribution.apiKeyId);
    if (unidentified) {
      throw new UsageCollectionFailedError(
        'The attributed user or API key is required',
        describe(command),
      );
    }
    for (const [name, amount] of Object.entries(
      command.consumption.amounts(),
    )) {
      if (amount < 0) {
        throw new InvalidUsageDataError(`${name} cannot be negative`, {
          [name]: amount,
        });
      }
    }
  }

  private emitUsageCollected(usage: Usage, command: CollectUsageCommand): void {
    this.eventEmitter
      .emitAsync(
        UsageCollectedEvent.EVENT_NAME,
        new UsageCollectedEvent(usage, command.mode),
      )
      .catch((err: unknown) => {
        this.logger.error(
          {
            error: err instanceof Error ? err.message : 'Unknown error',
            usageId: usage.id,
          },
          'Failed to emit UsageCollectedEvent',
        );
      });
  }
}

function describe(command: CollectUsageCommand): Record<string, unknown> {
  const { attribution, consumption } = command;
  return {
    organizationId: command.organizationId,
    attributionType: attribution.type,
    userId: attribution instanceof UserAttribution ? attribution.userId : null,
    apiKeyId:
      attribution instanceof ApiKeyAttribution ? attribution.apiKeyId : null,
    category: command.category,
    consumptionKind: consumption.kind,
    provider: consumption.providerModel.provider,
    modelName: consumption.providerModel.modelName,
    ...consumption.amounts(),
    requestId: command.requestId,
  };
}
