import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedAcademyError } from 'src/domain/academy/application/academy.errors';
import { AcademyExternalTrainingRepository } from 'src/domain/academy/application/ports/academy-external-training.repository.port';
import { RemoveExternalTrainingCommand } from './remove-external-training.command';

@Injectable()
export class RemoveExternalTrainingUseCase {
  private readonly logger = new Logger(RemoveExternalTrainingUseCase.name);

  constructor(
    private readonly externalTrainingRepository: AcademyExternalTrainingRepository,
  ) {}

  @HandleUnexpectedErrors(UnexpectedAcademyError)
  async execute(command: RemoveExternalTrainingCommand): Promise<void> {
    this.logger.log(
      { userId: command.userId },
      'Removing external academy training',
    );
    await this.externalTrainingRepository.deleteByUser(command.userId);
  }
}
