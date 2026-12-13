import type { User } from 'src/iam/users/domain/user.entity';

export class PublishUserCreatedCommand {
  constructor(readonly user: User) {}
}
