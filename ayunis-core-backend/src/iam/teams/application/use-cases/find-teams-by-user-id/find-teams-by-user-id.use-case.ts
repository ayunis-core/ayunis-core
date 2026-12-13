import { Injectable, Logger } from '@nestjs/common';
import { TeamsRepository } from 'src/iam/teams/application/ports/teams.repository.port';
import { Team } from 'src/iam/teams/domain/team.entity';
import { FindTeamsByUserIdQuery } from './find-teams-by-user-id.query';
import { UnexpectedTeamError } from 'src/iam/teams/application/teams.errors';
import { ApplicationError } from 'src/common/errors/base.error';

@Injectable()
export class FindTeamsByUserIdUseCase {
  private readonly logger = new Logger(FindTeamsByUserIdUseCase.name);

  constructor(private readonly teamsRepository: TeamsRepository) {}

  async execute(query: FindTeamsByUserIdQuery): Promise<Team[]> {
    this.logger.log({ userId: query.userId }, 'execute');

    try {
      return await this.teamsRepository.findByUserId(query.userId);
    } catch (error) {
      if (error instanceof ApplicationError) {
        throw error;
      }
      this.logger.error(
        {
          err: error as Error,
          userId: query.userId,
        },
        'Failed to find teams by user ID',
      );
      throw new UnexpectedTeamError(error);
    }
  }
}
