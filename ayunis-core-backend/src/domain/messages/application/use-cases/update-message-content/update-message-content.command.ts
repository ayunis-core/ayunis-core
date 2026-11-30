import type { Message } from 'src/domain/messages/domain/message.entity';

export class UpdateMessageContentCommand {
  constructor(public readonly message: Message) {}
}
