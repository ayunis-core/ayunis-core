import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OnboardingRepository } from 'src/iam/onboarding/application/ports/onboarding.repository.port';
import { LocalOnboardingRepository } from './infrastructure/persistence/local/local-onboarding.repository';
import { OnboardingMapper } from './infrastructure/persistence/local/mappers/onboarding.mapper';
import { OnboardingRecord } from './infrastructure/persistence/local/schema/onboarding.record';
import { GetOnboardingUseCase } from './application/use-cases/get-onboarding/get-onboarding.use-case';
import { UpdateOnboardingUseCase } from './application/use-cases/update-onboarding/update-onboarding.use-case';
import { OnboardingController } from './presenters/http/onboarding.controller';
import { OnboardingResponseDtoMapper } from './presenters/http/mappers/onboarding-response-dto.mapper';
import { MarkWelcomeVideoSeenUseCase } from './application/use-cases/mark-welcome-video-seen/mark-welcome-video-seen.use-case';
import { GetOnboardingStageUseCase } from './application/use-cases/get-onboarding-stage/get-onboarding-stage.use-case';
import { CompleteOrgSetupUseCase } from './application/use-cases/complete-org-setup/complete-org-setup.use-case';
import { MemoryModule } from 'src/domain/memory/memory.module';
import { ModelsModule } from 'src/domain/models/models.module';
import { SkillsModule } from 'src/domain/skills/skills.module';
import { PermissionsModule } from 'src/iam/permissions/permissions.module';
import { ThreadsModule } from 'src/domain/threads/threads.module';
import { OrgsModule } from 'src/iam/orgs/orgs.module';
import { ChatSettingsModule } from 'src/domain/chat-settings/chat-settings.module';
import { FeatureFlagsModule } from 'src/iam/feature-flags/feature-flags.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([OnboardingRecord]),
    MemoryModule,
    ModelsModule,
    SkillsModule,
    PermissionsModule,
    ThreadsModule,
    OrgsModule,
    ChatSettingsModule,
    FeatureFlagsModule,
  ],
  controllers: [OnboardingController],
  providers: [
    {
      provide: OnboardingRepository,
      useClass: LocalOnboardingRepository,
    },
    OnboardingMapper,
    GetOnboardingUseCase,
    UpdateOnboardingUseCase,
    MarkWelcomeVideoSeenUseCase,
    GetOnboardingStageUseCase,
    CompleteOrgSetupUseCase,
    OnboardingResponseDtoMapper,
  ],
  exports: [
    GetOnboardingUseCase,
    UpdateOnboardingUseCase,
    MarkWelcomeVideoSeenUseCase,
  ],
})
export class OnboardingModule {}
