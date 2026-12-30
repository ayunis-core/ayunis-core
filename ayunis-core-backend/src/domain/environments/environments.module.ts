import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EnvironmentsRepository } from 'src/domain/environments/application/ports/environments.repository.port';
import { EnvironmentRunnerGuard } from 'src/domain/environments/application/guards/environment-runner.guard';
import { EnvironmentCredentialFactory } from 'src/domain/environments/application/services/environment-credential.factory';
import { AccessibleEnvironmentsService } from 'src/domain/environments/application/services/accessible-environments.service';
import { EnvironmentLinksRegistry } from 'src/domain/environments/application/services/environment-links.registry';
import { EnvironmentRunnerAccessService } from 'src/domain/environments/application/services/environment-runner-access.service';
import { EnvironmentSetupTokenFactory } from 'src/domain/environments/application/services/environment-setup-token.factory';
import { CanAudienceUseEnvironmentUseCase } from 'src/domain/environments/application/use-cases/can-audience-use-environment/can-audience-use-environment.use-case';
import { GetEnvironmentAvailabilityUseCase } from 'src/domain/environments/application/use-cases/get-environment-availability/get-environment-availability.use-case';
import { CallEnvironmentToolUseCase } from 'src/domain/environments/application/use-cases/call-environment-tool/call-environment-tool.use-case';
import { AuthenticateEnvironmentRunnerUseCase } from 'src/domain/environments/application/use-cases/authenticate-environment-runner/authenticate-environment-runner.use-case';
import { CreateEnvironmentUseCase } from 'src/domain/environments/application/use-cases/create-environment/create-environment.use-case';
import { DeleteEnvironmentUseCase } from 'src/domain/environments/application/use-cases/delete-environment/delete-environment.use-case';
import { DisconnectEnvironmentUseCase } from 'src/domain/environments/application/use-cases/disconnect-environment/disconnect-environment.use-case';
import { GetEnvironmentToolsUseCase } from 'src/domain/environments/application/use-cases/get-environment-tools/get-environment-tools.use-case';
import { GetEnvironmentUseCase } from 'src/domain/environments/application/use-cases/get-environment/get-environment.use-case';
import { IssueEnvironmentSetupTokenUseCase } from 'src/domain/environments/application/use-cases/issue-environment-setup-token/issue-environment-setup-token.use-case';
import { ListAccessibleEnvironmentsUseCase } from 'src/domain/environments/application/use-cases/list-accessible-environments/list-accessible-environments.use-case';
import { ListEnvironmentsUseCase } from 'src/domain/environments/application/use-cases/list-environments/list-environments.use-case';
import { OpenEnvironmentSessionUseCase } from 'src/domain/environments/application/use-cases/open-environment-session/open-environment-session.use-case';
import { PollEnvironmentSessionUseCase } from 'src/domain/environments/application/use-cases/poll-environment-session/poll-environment-session.use-case';
import { ReceiveEnvironmentMessagesUseCase } from 'src/domain/environments/application/use-cases/receive-environment-messages/receive-environment-messages.use-case';
import { RegisterEnvironmentRunnerUseCase } from 'src/domain/environments/application/use-cases/register-environment-runner/register-environment-runner.use-case';
import { UpdateEnvironmentUseCase } from 'src/domain/environments/application/use-cases/update-environment/update-environment.use-case';
import { PostgresEnvironmentsRepository } from 'src/domain/environments/infrastructure/persistence/postgres/postgres-environments.repository';
import { EnvironmentAssignmentRecord } from 'src/domain/environments/infrastructure/persistence/postgres/schema/environment-assignment.record';
import { EnvironmentRecord } from 'src/domain/environments/infrastructure/persistence/postgres/schema/environment.record';
import { AccessibleEnvironmentsController } from 'src/domain/environments/presenters/http/accessible-environments.controller';
import { EnvironmentRunnerController } from 'src/domain/environments/presenters/http/environment-runner.controller';
import { EnvironmentsController } from 'src/domain/environments/presenters/http/environments.controller';
import { FeatureFlagsModule } from 'src/iam/feature-flags/feature-flags.module';
import { OrgsModule } from 'src/iam/orgs/orgs.module';
import { TeamsApplicationModule } from 'src/iam/teams/teams-application.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([EnvironmentRecord, EnvironmentAssignmentRecord]),
    FeatureFlagsModule,
    OrgsModule,
    TeamsApplicationModule,
  ],
  controllers: [
    EnvironmentsController,
    AccessibleEnvironmentsController,
    EnvironmentRunnerController,
  ],
  providers: [
    {
      provide: EnvironmentsRepository,
      useClass: PostgresEnvironmentsRepository,
    },
    EnvironmentSetupTokenFactory,
    EnvironmentCredentialFactory,
    EnvironmentLinksRegistry,
    EnvironmentRunnerAccessService,
    AccessibleEnvironmentsService,
    EnvironmentRunnerGuard,
    ListEnvironmentsUseCase,
    CreateEnvironmentUseCase,
    GetEnvironmentUseCase,
    UpdateEnvironmentUseCase,
    IssueEnvironmentSetupTokenUseCase,
    DeleteEnvironmentUseCase,
    DisconnectEnvironmentUseCase,
    ListAccessibleEnvironmentsUseCase,
    GetEnvironmentToolsUseCase,
    CallEnvironmentToolUseCase,
    GetEnvironmentAvailabilityUseCase,
    CanAudienceUseEnvironmentUseCase,
    RegisterEnvironmentRunnerUseCase,
    AuthenticateEnvironmentRunnerUseCase,
    OpenEnvironmentSessionUseCase,
    PollEnvironmentSessionUseCase,
    ReceiveEnvironmentMessagesUseCase,
  ],
  exports: [
    ListAccessibleEnvironmentsUseCase,
    GetEnvironmentToolsUseCase,
    CallEnvironmentToolUseCase,
    GetEnvironmentAvailabilityUseCase,
    CanAudienceUseEnvironmentUseCase,
  ],
})
export class EnvironmentsModule {}
