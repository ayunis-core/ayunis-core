import { Injectable } from '@nestjs/common';
import { FindUserByEmailQuery } from './find-user-by-email.query';
import { User } from 'src/iam/users/domain/user.entity';
import { UsersRepository } from 'src/iam/users/application/ports/users.repository.port';

@Injectable()
export class FindUserByEmailUseCase {
  constructor(private readonly usersRepository: UsersRepository) {}

  async execute(query: FindUserByEmailQuery): Promise<User | null> {
    return await this.usersRepository.findOneByEmail(query.email);
  }
}
