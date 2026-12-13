import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ApiKeysRepository } from 'src/iam/api-keys/application/ports/api-keys.repository.port';
import { LocalApiKeysRepository } from 'src/iam/api-keys/infrastructure/persistence/local/local-api-keys.repository';
import { ApiKeyRecord } from 'src/iam/api-keys/infrastructure/persistence/local/schema/api-key.record';

import { CreateApiKeyUseCase } from './application/use-cases/create-api-key/create-api-key.use-case';
import { ListApiKeysByOrgUseCase } from './application/use-cases/list-api-keys-by-org/list-api-keys-by-org.use-case';
import { RevokeApiKeyUseCase } from './application/use-cases/revoke-api-key/revoke-api-key.use-case';
import { UpdateApiKeyUseCase } from './application/use-cases/update-api-key/update-api-key.use-case';
import { ValidateApiKeyUseCase } from './application/use-cases/validate-api-key/validate-api-key.use-case';

import { ApiKeysController } from './presenters/http/api-keys.controller';
import { ApiKeyDtoMapper } from './presenters/http/mappers/api-key-dto.mapper';

import { HashingModule } from 'src/iam/hashing/hashing.module';

@Module({
  imports: [TypeOrmModule.forFeature([ApiKeyRecord]), HashingModule],
  controllers: [ApiKeysController],
  providers: [
    { provide: ApiKeysRepository, useClass: LocalApiKeysRepository },
    CreateApiKeyUseCase,
    ListApiKeysByOrgUseCase,
    RevokeApiKeyUseCase,
    UpdateApiKeyUseCase,
    ValidateApiKeyUseCase,
    ApiKeyDtoMapper,
  ],
  exports: [
    CreateApiKeyUseCase,
    ListApiKeysByOrgUseCase,
    RevokeApiKeyUseCase,
    ValidateApiKeyUseCase,
  ],
})
export class ApiKeysModule {}
