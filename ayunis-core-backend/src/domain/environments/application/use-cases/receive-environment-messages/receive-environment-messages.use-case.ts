import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedEnvironmentError } from 'src/domain/environments/application/environments.errors';
import { EnvironmentLinksRegistry } from 'src/domain/environments/application/services/environment-links.registry';
import { ReceiveEnvironmentMessagesCommand } from './receive-environment-messages.command';

/** Hands the messages a runner posted to the environment's MCP client. */
@Injectable()
export class ReceiveEnvironmentMessagesUseCase {
  private readonly logger = new Logger(ReceiveEnvironmentMessagesUseCase.name);

  constructor(private readonly links: EnvironmentLinksRegistry) {}

  @HandleUnexpectedErrors(UnexpectedEnvironmentError)
  execute(command: ReceiveEnvironmentMessagesCommand): Promise<void> {
    const { runner, sessionId, request } = command;
    this.logger.debug(
      {
        environmentId: runner.environmentId,
        messages: request.messages.length,
      },
      'Environment runner posted messages',
    );
    this.links.receive({ ...runner, sessionId }, request);
    return Promise.resolve();
  }
}
