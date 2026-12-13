import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UserCreatedEventPublisher } from 'src/iam/users/application/services/user-created-event-publisher.service';
import type { PublishUserCreatedCommand } from 'src/iam/users/application/use-cases/publish-user-created/publish-user-created.command';
import { UserUnexpectedError } from 'src/iam/users/application/users.errors';

@Injectable()
export class PublishUserCreatedUseCase {
  private readonly logger = new Logger(PublishUserCreatedUseCase.name);

  constructor(private readonly publisher: UserCreatedEventPublisher) {}

  @HandleUnexpectedErrors(UserUnexpectedError)
  execute(command: PublishUserCreatedCommand): Promise<void> {
    this.logger.log({ userId: command.user.id }, 'publishUserCreated');
    this.publisher.publish(command.user);
    return Promise.resolve();
  }
}
