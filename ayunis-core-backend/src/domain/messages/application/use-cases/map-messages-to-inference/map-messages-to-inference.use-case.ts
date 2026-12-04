import type { Message as InferenceMessage } from '@ayunis/inference';
import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { stripReplayedToolNulls } from 'src/common/util/strip-replayed-tool-nulls';
import { UnexpectedMessageError } from 'src/domain/messages/application/messages.errors';
import { toInferenceMessages } from 'src/domain/messages/application/mappers/message-to-inference.mapper';
import { ImageContentService } from 'src/domain/messages/application/services/image-content.service';
import { pairToolResults } from 'src/domain/messages/application/utils/pair-tool-results.util';
import { MapMessagesToInferenceCommand } from './map-messages-to-inference.command';

/**
 * Converts the backend's thread messages into the provider-agnostic
 * `@ayunis/inference` messages the agent runtime consumes for `run({ messages })`.
 */
@Injectable()
export class MapMessagesToInferenceUseCase {
  private readonly logger = new Logger(MapMessagesToInferenceUseCase.name);

  constructor(private readonly imageContentService: ImageContentService) {}

  @HandleUnexpectedErrors(UnexpectedMessageError)
  async execute(
    command: MapMessagesToInferenceCommand,
  ): Promise<InferenceMessage[]> {
    this.logger.log(
      {
        count: command.messages.length,
      },
      'Mapping thread messages to inference',
    );
    const messages = await toInferenceMessages(
      command.messages,
      command.orgId,
      this.imageContentService,
    );
    const paired = pairToolResults(
      stripReplayedToolNulls(messages, command.tools),
    );
    if (paired.placeholderCount > 0 || paired.droppedResultCount > 0) {
      this.logger.warn(
        {
          placeholderCount: paired.placeholderCount,
          droppedResultCount: paired.droppedResultCount,
        },
        'Repaired unpaired tool results in thread history',
      );
    }
    return paired.messages;
  }
}
