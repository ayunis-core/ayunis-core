import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EnvironmentsRepository } from 'src/domain/environments/application/ports/environments.repository.port';
import { EnvironmentSetupTokenFactory } from 'src/domain/environments/application/services/environment-setup-token.factory';
import { CreateEnvironmentUseCase } from 'src/domain/environments/application/use-cases/create-environment/create-environment.use-case';
import { DeleteEnvironmentUseCase } from 'src/domain/environments/application/use-cases/delete-environment/delete-environment.use-case';
import { GetEnvironmentUseCase } from 'src/domain/environments/application/use-cases/get-environment/get-environment.use-case';
import { IssueEnvironmentSetupTokenUseCase } from 'src/domain/environments/application/use-cases/issue-environment-setup-token/issue-environment-setup-token.use-case';
import { ListAccessibleEnvironmentsUseCase } from 'src/domain/environments/application/use-cases/list-accessible-environments/list-accessible-environments.use-case';
import { ListEnvironmentsUseCase } from 'src/domain/environments/application/use-cases/list-environments/list-environments.use-case';
import { UpdateEnvironmentUseCase } from 'src/domain/environments/application/use-cases/update-environment/update-environment.use-case';
import { PostgresEnvironmentsRepository } from 'src/domain/environments/infrastructure/persistence/postgres/postgres-environments.repository';
import { EnvironmentAssignmentRecord } from 'src/domain/environments/infrastructure/persistence/postgres/schema/environment-assignment.record';
import { EnvironmentRecord } from 'src/domain/environments/infrastructure/persistence/postgres/schema/environment.record';
import { EnvironmentsController } from 'src/domain/environments/presenters/http/environments.controller';
import { FeatureFlagsModule } from 'src/iam/feature-flags/feature-flags.module';
import { TeamsApplicationModule } from 'src/iam/teams/teams-application.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([EnvironmentRecord, EnvironmentAssignmentRecord]),
    FeatureFlagsModule,
    TeamsApplicationModule,
  ],
  controllers: [EnvironmentsController],
  providers: [
    {
      provide: EnvironmentsRepository,
      useClass: PostgresEnvironmentsRepository,
    },
    EnvironmentSetupTokenFactory,
    ListEnvironmentsUseCase,
    CreateEnvironmentUseCase,
    GetEnvironmentUseCase,
    UpdateEnvironmentUseCase,
    IssueEnvironmentSetupTokenUseCase,
    DeleteEnvironmentUseCase,
    ListAccessibleEnvironmentsUseCase,
  ],
  exports: [ListAccessibleEnvironmentsUseCase],
})
export class EnvironmentsModule {}
