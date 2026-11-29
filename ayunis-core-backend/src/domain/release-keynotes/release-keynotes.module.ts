import { Module } from '@nestjs/common';
import { ReleaseKeynoteViewsRepository } from './application/ports/release-keynote-views.repository';
import { FindMyReleaseKeynoteStateUseCase } from './application/use-cases/find-my-release-keynote-state/find-my-release-keynote-state.use-case';
import { MarkReleaseKeynoteSeenUseCase } from './application/use-cases/mark-release-keynote-seen/mark-release-keynote-seen.use-case';
import { LocalReleaseKeynoteViewsRepositoryModule } from './infrastructure/persistence/local/local-release-keynote-views-repository.module';
import { LocalReleaseKeynoteViewsRepository } from './infrastructure/persistence/local/local-release-keynote-views.repository';
import { ReleaseKeynotesController } from './presenters/http/release-keynotes.controller';

@Module({
  imports: [LocalReleaseKeynoteViewsRepositoryModule],
  controllers: [ReleaseKeynotesController],
  providers: [
    {
      provide: ReleaseKeynoteViewsRepository,
      useExisting: LocalReleaseKeynoteViewsRepository,
    },
    FindMyReleaseKeynoteStateUseCase,
    MarkReleaseKeynoteSeenUseCase,
  ],
})
export class ReleaseKeynotesModule {}
