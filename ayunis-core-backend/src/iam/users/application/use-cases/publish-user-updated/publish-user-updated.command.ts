import type { User } from 'src/iam/users/domain/user.entity';

export class PublishUserUpdatedCommand {
  constructor(readonly user: User) {}
}
