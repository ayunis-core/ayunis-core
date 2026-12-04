import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PermittedLanguageModelDeletingEvent } from 'src/domain/models/application/events/permitted-language-model-deleting.event';
import { ReplaceModelWithUserDefaultCommand } from 'src/domain/threads/application/use-cases/replace-model-with-user-default/replace-model-with-user-default.command';
import { ReplaceModelWithUserDefaultUseCase } from 'src/domain/threads/application/use-cases/replace-model-with-user-default/replace-model-with-user-default.use-case';

/**
 * Moves the threads of a language-model permit that is being deleted to
 * their owner's effective default. Threads would otherwise keep no model
 * (onDelete: SET NULL) and could no longer be continued.
 */
@Injectable()
export class PermittedLanguageModelDeletingListener {
  constructor(
    private readonly replaceModelWithUserDefaultUseCase: ReplaceModelWithUserDefaultUseCase,
  ) {}

  // Unsuppressed: a thread without another model to move to fails the
  // deletion instead of losing its model.
  @OnEvent(PermittedLanguageModelDeletingEvent.EVENT_NAME, {
    suppressErrors: false,
  })
  async handle(event: PermittedLanguageModelDeletingEvent): Promise<void> {
    await this.replaceModelWithUserDefaultUseCase.execute(
      new ReplaceModelWithUserDefaultCommand({
        orgId: event.orgId,
        oldPermittedModelId: event.permittedModelId,
      }),
    );
  }
}
