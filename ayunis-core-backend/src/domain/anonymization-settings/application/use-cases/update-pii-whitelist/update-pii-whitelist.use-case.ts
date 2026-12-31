import { Injectable, Logger } from '@nestjs/common';
import { ApplicationError } from 'src/common/errors/base.error';
import { AnonymizationWhitelistRepository } from 'src/domain/anonymization-settings/application/ports/anonymization-whitelist.repository.port';
import { UnexpectedAnonymizationSettingsError } from 'src/domain/anonymization-settings/application/anonymization-settings.errors';
import type {
  UpdatePiiWhitelistCommand,
  UpdatePiiWhitelistEntryInput,
} from './update-pii-whitelist.command';
import { AnonymizationWhitelistEntry } from 'src/domain/anonymization-settings/domain/anonymization-whitelist-entry.entity';
import { assertValidWhitelist } from 'src/domain/anonymization-settings/domain/valid-whitelist';
import type { UUID } from 'crypto';

@Injectable()
export class UpdatePiiWhitelistUseCase {
  private readonly logger = new Logger(UpdatePiiWhitelistUseCase.name);

  constructor(private readonly repository: AnonymizationWhitelistRepository) {}

  async execute(
    command: UpdatePiiWhitelistCommand,
  ): Promise<AnonymizationWhitelistEntry[]> {
    this.logger.debug(
      {
        orgId: command.orgId,
        entryCount: command.entries.length,
      },
      'Updating PII whitelist',
    );

    try {
      assertValidWhitelist(command.entries);
      const entities = command.entries.map((entry) =>
        this.toEntity(command.orgId, entry),
      );
      return await this.repository.replaceForOrg(command.orgId, entities);
    } catch (error) {
      if (error instanceof ApplicationError) throw error;

      this.logger.error(
        {
          err: error as Error,
          orgId: command.orgId,
        },
        'Failed to update PII whitelist',
      );

      throw new UnexpectedAnonymizationSettingsError('update', {
        orgId: command.orgId,
        ...(error instanceof Error && { originalError: error.message }),
      });
    }
  }

  private toEntity(
    orgId: UUID,
    entry: UpdatePiiWhitelistEntryInput,
  ): AnonymizationWhitelistEntry {
    return new AnonymizationWhitelistEntry({
      orgId,
      category: entry.category,
      pattern: entry.pattern,
    });
  }
}
