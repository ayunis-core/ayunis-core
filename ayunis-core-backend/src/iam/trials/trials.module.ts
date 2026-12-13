import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsageModule } from 'src/domain/usage/usage.module';
import { SubscriptionsModule } from 'src/iam/subscriptions/subscriptions.module';
import { CreateTrialUseCase } from './application/use-cases/create-trial/create-trial.use-case';
import { GetTrialStandingUseCase } from './application/use-cases/get-trial-standing/get-trial-standing.use-case';
import { UpdateTrialUseCase } from './application/use-cases/update-trial/update-trial.use-case';
import { TrialRepository } from 'src/iam/trials/application/ports/trial.repository.port';
import { LocalTrialsRepository } from './infrastructure/persistence/local/local-trials.repository';
import { TrialRecord } from './infrastructure/persistence/local/schema/trial.record';
import { SuperAdminTrialsController } from './presenters/http/super-admin-trials.controller';
import { SuperAdminTrialResponseDtoMapper } from './presenters/http/mappers/super-admin-trial-response-dto.mapper';

@Module({
  imports: [
    TypeOrmModule.forFeature([TrialRecord]),
    SubscriptionsModule,
    UsageModule,
  ],
  controllers: [SuperAdminTrialsController],
  providers: [
    {
      provide: TrialRepository,
      useClass: LocalTrialsRepository,
    },
    CreateTrialUseCase,
    GetTrialStandingUseCase,
    UpdateTrialUseCase,
    SuperAdminTrialResponseDtoMapper,
  ],
  exports: [CreateTrialUseCase, GetTrialStandingUseCase, UpdateTrialUseCase],
})
export class TrialsModule {}
