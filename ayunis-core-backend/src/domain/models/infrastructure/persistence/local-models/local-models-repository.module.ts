import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  ModelRecord,
  LanguageModelRecord,
  EmbeddingModelRecord,
  ImageGenerationModelRecord,
} from './schema/model.record';
import { LocalModelsRepository } from './local-models.repository';
import { ModelsRepository } from 'src/domain/models/application/ports/models.repository.port';
import { ModelMapper } from './mappers/model.mapper';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ModelRecord,
      LanguageModelRecord,
      EmbeddingModelRecord,
      ImageGenerationModelRecord,
    ]),
  ],
  providers: [
    LocalModelsRepository,
    ModelMapper,
    {
      provide: ModelsRepository,
      useClass: LocalModelsRepository,
    },
  ],
  exports: [LocalModelsRepository, ModelMapper, ModelsRepository],
})
export class LocalModelsRepositoryModule {}
