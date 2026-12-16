import { UnexpectedSkillError } from 'src/domain/skills/application/skills.errors';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import type { Skill } from 'src/domain/skills/domain/skill';
import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';

import { InstallSkillFromMarketplaceCommand } from './install-skill-from-marketplace.command';
import { ContextService } from 'src/common/context/services/context.service';
import { ApplicationError } from 'src/common/errors/base.error';
import { MarketplaceInstallFailedError } from 'src/domain/skills/application/skills.errors';
import { MarketplaceSkillInstallationService } from 'src/domain/skills/application/services/marketplace-skill-installation.service';
import { MarketplaceSkillInstalledEvent } from 'src/domain/skills/application/events/marketplace-skill-installed.event';
import { SkillMadeAvailableNotifier } from 'src/domain/skills/application/services/skill-made-available-notifier.service';

@Injectable()
export class InstallSkillFromMarketplaceUseCase {
  private readonly logger = new Logger(InstallSkillFromMarketplaceUseCase.name);

  constructor(
    private readonly skillInstallationService: MarketplaceSkillInstallationService,
    private readonly contextService: ContextService,
    private readonly eventEmitter: EventEmitter2,
    private readonly availableNotifier: SkillMadeAvailableNotifier,
  ) {}

  @HandleUnexpectedErrors(UnexpectedSkillError)
  async execute(command: InstallSkillFromMarketplaceCommand): Promise<Skill> {
    this.logger.log(
      { identifier: command.identifier, ownerType: command.owner.type },
      'execute',
    );

    const userId = this.contextService.get('userId');
    const orgId = this.contextService.get('orgId');
    if (!userId || !orgId) {
      throw new UnauthorizedException('User not authenticated');
    }

    try {
      const skill = await this.skillInstallationService.installFromMarketplace(
        command.identifier,
        userId,
        command.owner,
      );

      const identifier = skill.marketplaceIdentifier ?? command.identifier;
      this.eventEmitter
        .emitAsync(
          MarketplaceSkillInstalledEvent.EVENT_NAME,
          new MarketplaceSkillInstalledEvent(userId, orgId, identifier),
        )
        .catch((err: unknown) => {
          this.logger.error(
            {
              err: err as Error,
              identifier,
              userId,
            },
            'Failed to emit MarketplaceSkillInstalledEvent',
          );
        });
      await this.availableNotifier.notify(skill);

      return skill;
    } catch (error) {
      if (error instanceof ApplicationError) {
        throw error;
      }
      this.logger.error(
        {
          identifier: command.identifier,
          userId,
          err: error as Error,
        },
        'Failed to install marketplace skill',
      );
      throw new MarketplaceInstallFailedError(command.identifier);
    }
  }
}
