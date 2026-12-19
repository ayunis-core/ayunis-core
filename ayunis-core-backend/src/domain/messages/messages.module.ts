import { Module, forwardRef } from '@nestjs/common';
import { MESSAGES_REPOSITORY } from 'src/domain/messages/application/ports/messages.repository.port';
import { LocalMessagesRepository } from './infrastructure/persistence/local/local-messages.repository';
import { LocalMessagesRepositoryModule } from './infrastructure/persistence/local/local-messages-repository.module';
import { StorageModule } from 'src/domain/storage/storage.module';

// Use Cases
import { CreateUserMessageUseCase } from './application/use-cases/create-user-message/create-user-message.use-case';
import { CreateSystemMessageUseCase } from './application/use-cases/create-system-message/create-system-message.use-case';
import { SaveAssistantMessageUseCase } from './application/use-cases/save-assistant-message/save-assistant-message.use-case';
import { CreateToolResultMessageUseCase } from './application/use-cases/create-tool-result-message/create-tool-result-message.use-case';
import { DeleteMessageUseCase } from './application/use-cases/delete-message/delete-message.use-case';
import { DeleteMessagesUseCase } from './application/use-cases/delete-messages/delete-messages.use-case';
import { EditUserMessageUseCase } from './application/use-cases/edit-user-message/edit-user-message.use-case';
import { CleanupOrphanedImagesUseCase } from './application/use-cases/cleanup-orphaned-images/cleanup-orphaned-images.use-case';
import { MapMessagesToInferenceUseCase } from './application/use-cases/map-messages-to-inference/map-messages-to-inference.use-case';
import { PrepareImagesForInferenceUseCase } from './application/use-cases/prepare-images-for-inference/prepare-images-for-inference.use-case';

// Services
import { ImageContentService } from './application/services/image-content.service';
import { ImageUploadNormalizer } from './application/services/image-upload-normalizer.service';

import { ImageNormalizerPort } from './application/ports/image-normalizer.port';
import { SharpImageNormalizer } from 'src/domain/messages/infrastructure/adapters/images/sharp-image-normalizer';

// Tasks
import { OrphanedImagesCleanupTask } from './infrastructure/tasks/orphaned-images-cleanup.task';

import { ModelsModule } from 'src/domain/models/models.module';
import { ThreadPiiMasksModule } from 'src/domain/thread-pii-masks/thread-pii-masks.module';
@Module({
  imports: [
    LocalMessagesRepositoryModule,
    forwardRef(() => StorageModule),
    ModelsModule,
    ThreadPiiMasksModule,
  ],
  providers: [
    {
      provide: MESSAGES_REPOSITORY,
      useExisting: LocalMessagesRepository,
    },
    { provide: ImageNormalizerPort, useClass: SharpImageNormalizer },
    // Use Cases
    CreateUserMessageUseCase,
    CreateSystemMessageUseCase,
    SaveAssistantMessageUseCase,
    CreateToolResultMessageUseCase,
    DeleteMessageUseCase,
    DeleteMessagesUseCase,
    EditUserMessageUseCase,
    CleanupOrphanedImagesUseCase,
    MapMessagesToInferenceUseCase,
    PrepareImagesForInferenceUseCase,
    // Services
    ImageContentService,
    ImageUploadNormalizer,
    // Tasks
    OrphanedImagesCleanupTask,
  ],
  exports: [
    // Use Cases
    CreateUserMessageUseCase,
    CreateSystemMessageUseCase,
    SaveAssistantMessageUseCase,
    CreateToolResultMessageUseCase,
    DeleteMessageUseCase,
    DeleteMessagesUseCase,
    EditUserMessageUseCase,
    CleanupOrphanedImagesUseCase,
    MapMessagesToInferenceUseCase,
    PrepareImagesForInferenceUseCase,
  ],
})
export class MessagesModule {}
