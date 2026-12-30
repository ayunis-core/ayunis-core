import { Injectable, Logger } from '@nestjs/common';
import { UsersRepository } from 'src/iam/users/application/ports/users.repository.port';
import { FindUsersByIdsQuery } from './find-users-by-ids.query';
import { User } from 'src/iam/users/domain/user.entity';
import { UserUnexpectedError } from 'src/iam/users/application/users.errors';
import { UserError } from 'src/iam/users/domain/user.errors';
import { ContextService } from 'src/common/context/services/context.service';
import { getRequiredOrgId } from 'src/common/context/required-context';

@Injectable()
export class FindUsersByIdsUseCase {
  private readonly logger = new Logger(FindUsersByIdsUseCase.name);

  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly contextService: ContextService,
  ) {}

  async execute(query: FindUsersByIdsQuery): Promise<User[]> {
    const orgId = getRequiredOrgId(this.contextService);

    this.logger.log({ idCount: query.ids.length, orgId }, 'execute');

    try {
      return await this.usersRepository.findManyByIdsAndOrgId(query.ids, orgId);
    } catch (error) {
      if (error instanceof UserError) {
        throw error;
      }
      throw new UserUnexpectedError(error as Error);
    }
  }
}
