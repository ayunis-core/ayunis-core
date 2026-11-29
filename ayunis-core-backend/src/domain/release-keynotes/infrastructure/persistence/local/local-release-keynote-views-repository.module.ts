import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LocalReleaseKeynoteViewsRepository } from './local-release-keynote-views.repository';
import { ReleaseKeynoteViewRecord } from './schema/release-keynote-view.record';

@Module({
  imports: [TypeOrmModule.forFeature([ReleaseKeynoteViewRecord])],
  providers: [LocalReleaseKeynoteViewsRepository],
  exports: [LocalReleaseKeynoteViewsRepository],
})
export class LocalReleaseKeynoteViewsRepositoryModule {}
