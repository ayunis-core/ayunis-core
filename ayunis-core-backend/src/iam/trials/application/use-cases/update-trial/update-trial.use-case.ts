import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { Trial } from 'src/iam/trials/domain/trial.entity';
import { TrialRepository } from 'src/iam/trials/application/ports/trial.repository.port';
import { UpdateTrialCommand } from './update-trial.command';
import {
  TrialNotFoundError,
  UnexpectedTrialError,
} from 'src/iam/trials/application/trial.errors';
import { ContextService } from 'src/common/context/services/context.service';
import { isSuperAdmin } from 'src/common/context/required-context';
import { UnauthorizedAccessError } from 'src/common/errors/unauthorized-access.error';

@Injectable()
export class UpdateTrialUseCase {
  private readonly logger = new Logger(UpdateTrialUseCase.name);

  constructor(
    private readonly trialRepository: TrialRepository,
    private readonly contextService: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedTrialError)
  async execute(command: UpdateTrialCommand): Promise<Trial> {
    if (!isSuperAdmin(this.contextService)) {
      throw new UnauthorizedAccessError({ orgId: command.orgId });
    }
    this.logger.log(
      {
        orgId: command.orgId,
        creditAllowance: command.creditAllowance,
        resetUsage: command.resetUsage,
      },
      'Updating trial for organization',
    );
    const trial = await this.trialRepository.update(command.orgId, {
      creditAllowance: command.creditAllowance,
      countingSince: command.resetUsage ? new Date() : undefined,
    });
    if (!trial) {
      throw new TrialNotFoundError(command.orgId);
    }
    return trial;
  }
}
