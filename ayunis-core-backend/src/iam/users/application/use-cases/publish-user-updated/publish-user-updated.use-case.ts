import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UserUpdatedEventPublisher } from 'src/iam/users/application/services/user-updated-event-publisher.service';
import type { PublishUserUpdatedCommand } from 'src/iam/users/application/use-cases/publish-user-updated/publish-user-updated.command';
import { UserUnexpectedError } from 'src/iam/users/application/users.errors';

@Injectable()
export class PublishUserUpdatedUseCase {
  private readonly logger = new Logger(PublishUserUpdatedUseCase.name);

  constructor(private readonly publisher: UserUpdatedEventPublisher) {}

  @HandleUnexpectedErrors(UserUnexpectedError)
  execute(command: PublishUserUpdatedCommand): Promise<void> {
    this.logger.log({ userId: command.user.id }, 'publishUserUpdated');
    this.publisher.publish(command.user);
    return Promise.resolve();
  }
}
