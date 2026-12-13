import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { ContextService } from 'src/common/context/services/context.service';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { RoutinesRepository } from 'src/domain/routines/application/ports/routines.repository.port';
import {
  RoutineInvalidAllowedDomainsError,
  RoutineInvalidScheduleError,
  UnexpectedRoutineError,
} from 'src/domain/routines/application/routines.errors';
import { RoutineModelService } from 'src/domain/routines/application/services/routine-model.service';
import { routineInternetSettings } from 'src/domain/routines/domain/routine-internet-access';
import { routineSchedule } from 'src/domain/routines/domain/routine-frequency';
import { Routine } from 'src/domain/routines/domain/routine.entity';
import { nextRoutineRunAt } from 'src/domain/routines/domain/routine-schedule';
import { CreateRoutineCommand } from './create-routine.command';

@Injectable()
export class CreateRoutineUseCase {
  private readonly logger = new Logger(CreateRoutineUseCase.name);

  constructor(
    private readonly routinesRepository: RoutinesRepository,
    private readonly routineModelService: RoutineModelService,
    private readonly contextService: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRoutineError)
  async execute(command: CreateRoutineCommand): Promise<Routine> {
    this.logger.log('Creating routine');
    const { userId, orgId } = getRequiredUserContext(this.contextService);
    const scheduled = routineSchedule(command.schedule);
    if (!scheduled.ok) throw new RoutineInvalidScheduleError(scheduled.problem);
    const { schedule } = scheduled;
    const internet = routineInternetSettings(
      command.internetAccess,
      command.allowedDomains,
    );
    if (!internet.ok)
      throw new RoutineInvalidAllowedDomainsError(internet.problem);
    const model = await this.routineModelService.select({
      modelId: command.modelId,
      mode: command.mode,
    });
    const id = randomUUID();
    return this.routinesRepository.create(
      new Routine({
        id,
        userId,
        orgId,
        name: command.name,
        prompt: command.prompt,
        ...model,
        schedule,
        ...internet.settings,
        enabled: command.enabled,
        sourceToolCallId: command.sourceToolCallId,
        marketplaceIdentifier: command.marketplaceIdentifier,
        nextRunAt: command.enabled
          ? nextRoutineRunAt({ id, schedule }, new Date())
          : null,
      }),
    );
  }
}
