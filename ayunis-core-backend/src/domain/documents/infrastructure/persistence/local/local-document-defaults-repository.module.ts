import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DocumentDefaultsRecord } from './schema/document-defaults.record';
import { LocalDocumentDefaultsRepository } from './local-document-defaults.repository';

@Module({
  imports: [TypeOrmModule.forFeature([DocumentDefaultsRecord])],
  providers: [LocalDocumentDefaultsRepository],
  exports: [LocalDocumentDefaultsRepository],
})
export class LocalDocumentDefaultsRepositoryModule {}
