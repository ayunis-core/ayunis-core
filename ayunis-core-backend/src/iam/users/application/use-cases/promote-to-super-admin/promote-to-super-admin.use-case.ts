import { Injectable, Logger } from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import { UsersRepository } from 'src/iam/users/application/ports/users.repository.port';
import { PromoteToSuperAdminCommand } from './promote-to-super-admin.command';
import { User } from 'src/iam/users/domain/user.entity';
import { SystemRole } from 'src/iam/users/domain/value-objects/system-role.enum';
import {
  UserNotFoundError,
  UserUnexpectedError,
} from 'src/iam/users/application/users.errors';
import { ApplicationError } from 'src/common/errors/base.error';

@Injectable()
export class PromoteToSuperAdminUseCase {
  private readonly logger = new Logger(PromoteToSuperAdminUseCase.name);

  constructor(private readonly usersRepository: UsersRepository) {}

  @Transactional()
  async execute(command: PromoteToSuperAdminCommand): Promise<User> {
    this.logger.log('execute');

    try {
      const user = await this.usersRepository.findOneByEmail(command.email);
      if (!user) {
        throw new UserNotFoundError(command.email);
      }

      if (user.systemRole === SystemRole.SUPER_ADMIN) {
        return user;
      }

      user.systemRole = SystemRole.SUPER_ADMIN;

      return await this.usersRepository.update(user);
    } catch (error) {
      if (error instanceof ApplicationError) {
        throw error;
      }
      this.logger.error(
        {
          error: error instanceof Error ? error.message : 'Unknown error',
        },
        'Error promoting user to super admin',
      );
      throw new UserUnexpectedError(error as Error);
    }
  }
}
