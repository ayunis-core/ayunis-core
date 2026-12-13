import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { Trial } from 'src/iam/trials/domain/trial.entity';
import { TrialRepository } from 'src/iam/trials/application/ports/trial.repository.port';
import { CreateTrialCommand } from './create-trial.command';
import {
  TrialAlreadyExistsError,
  UnexpectedTrialError,
} from 'src/iam/trials/application/trial.errors';

@Injectable()
export class CreateTrialUseCase {
  private readonly logger = new Logger(CreateTrialUseCase.name);

  constructor(private readonly trialRepository: TrialRepository) {}

  @HandleUnexpectedErrors(UnexpectedTrialError)
  async execute(command: CreateTrialCommand): Promise<Trial> {
    this.logger.log(
      { orgId: command.orgId, creditAllowance: command.creditAllowance },
      'Creating trial for organization',
    );
    const existingTrial = await this.trialRepository.findByOrgId(command.orgId);
    if (existingTrial) {
      throw new TrialAlreadyExistsError(command.orgId, {
        existingTrialId: existingTrial.id,
      });
    }
    return this.trialRepository.create(
      new Trial({
        orgId: command.orgId,
        creditAllowance: command.creditAllowance,
      }),
    );
  }
}
