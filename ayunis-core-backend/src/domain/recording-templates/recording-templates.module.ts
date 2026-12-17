import { Module } from '@nestjs/common';
import { ContextModule } from 'src/common/context/context.module';
import { WorkspacesModule } from 'src/domain/workspaces/workspaces.module';
import { FeatureFlagsModule } from 'src/iam/feature-flags/feature-flags.module';
import { PermissionsModule } from 'src/iam/permissions/permissions.module';
import { TeamsApplicationModule } from 'src/iam/teams/teams-application.module';
import { RecordingTemplateAccessService } from './application/services/recording-template-access.service';
import { CreateRecordingTemplateUseCase } from './application/use-cases/create-recording-template/create-recording-template.use-case';
import { DeleteRecordingTemplateUseCase } from './application/use-cases/delete-recording-template/delete-recording-template.use-case';
import { FindRecordingTemplateUseCase } from './application/use-cases/find-recording-template/find-recording-template.use-case';
import { ListRecordingTemplatesUseCase } from './application/use-cases/list-recording-templates/list-recording-templates.use-case';
import { UpdateRecordingTemplateUseCase } from './application/use-cases/update-recording-template/update-recording-template.use-case';
import { LocalRecordingTemplateRepositoryModule } from './infrastructure/persistence/local/local-recording-template-repository.module';
import { RecordingTemplateDtoMapper } from './presenters/http/mappers/recording-template-dto.mapper';
import { RecordingTemplatesController } from './presenters/http/recording-templates.controller';

@Module({
  imports: [
    LocalRecordingTemplateRepositoryModule,
    ContextModule,
    PermissionsModule,
    TeamsApplicationModule,
    WorkspacesModule,
    FeatureFlagsModule,
  ],
  providers: [
    RecordingTemplateAccessService,
    CreateRecordingTemplateUseCase,
    ListRecordingTemplatesUseCase,
    FindRecordingTemplateUseCase,
    UpdateRecordingTemplateUseCase,
    DeleteRecordingTemplateUseCase,
    RecordingTemplateDtoMapper,
  ],
  controllers: [RecordingTemplatesController],
})
export class RecordingTemplatesModule {}
