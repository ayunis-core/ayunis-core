import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UsageRepository } from 'src/domain/usage/application/ports/usage.repository.port';
import { UnexpectedUsageError } from 'src/domain/usage/application/usage.errors';
import { AnonymiseOrgUsageCommand } from './anonymise-org-usage.command';

/**
 * Moves every entry of a deleted organization to one new random organization
 * id, with new entry and request ids and without user or API key ids, so its
 * usage can still be analysed but no longer traced back to it.
 */
@Injectable()
export class AnonymiseOrgUsageUseCase {
  private readonly logger = new Logger(AnonymiseOrgUsageUseCase.name);

  constructor(private readonly usageRepository: UsageRepository) {}

  @HandleUnexpectedErrors(UnexpectedUsageError)
  async execute(command: AnonymiseOrgUsageCommand): Promise<void> {
    this.logger.log({ orgId: command.orgId }, 'Anonymising organization usage');
    const entries = await this.usageRepository.anonymiseOrganization(
      command.orgId,
      randomUUID(),
    );
    // Never log the new id: next to the old one it is the link the
    // anonymisation removes.
    this.logger.log(
      { orgId: command.orgId, entries },
      'Organization usage anonymised',
    );
  }
}
