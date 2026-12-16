import { forwardRef, Module } from '@nestjs/common';
import { ContextModule } from 'src/common/context/context.module';
import { WorkspacesModule } from 'src/domain/workspaces/workspaces.module';
import { FeatureFlagsModule } from 'src/iam/feature-flags/feature-flags.module';
import { PermissionsModule } from 'src/iam/permissions/permissions.module';
import { TeamsApplicationModule } from 'src/iam/teams/teams-application.module';
import { RecordingTemplateAccessService } from './application/services/recording-template-access.service';
import { RecordingTemplateDefaultAccessService } from './application/services/recording-template-default-access.service';
import { ClearRecordingTemplateDefaultUseCase } from './application/use-cases/clear-recording-template-default/clear-recording-template-default.use-case';
import { CreateRecordingTemplateUseCase } from './application/use-cases/create-recording-template/create-recording-template.use-case';
import { DeleteRecordingTemplateUseCase } from './application/use-cases/delete-recording-template/delete-recording-template.use-case';
import { FindManageableRecordingTemplatesUseCase } from './application/use-cases/find-manageable-recording-templates/find-manageable-recording-templates.use-case';
import { FindRecordingTemplateUseCase } from './application/use-cases/find-recording-template/find-recording-template.use-case';
import { FindUsableRecordingTemplateUseCase } from './application/use-cases/find-usable-recording-template/find-usable-recording-template.use-case';
import { GetEffectiveRecordingTemplateUseCase } from './application/use-cases/get-effective-recording-template/get-effective-recording-template.use-case';
import { ListRecordingTemplateDefaultsUseCase } from './application/use-cases/list-recording-template-defaults/list-recording-template-defaults.use-case';
import { ListRecordingTemplatesUseCase } from './application/use-cases/list-recording-templates/list-recording-templates.use-case';
import { SetRecordingTemplateDefaultUseCase } from './application/use-cases/set-recording-template-default/set-recording-template-default.use-case';
import { UpdateRecordingTemplateUseCase } from './application/use-cases/update-recording-template/update-recording-template.use-case';
import { LocalRecordingTemplateRepositoryModule } from './infrastructure/persistence/local/local-recording-template-repository.module';
import { RecordingTemplateDefaultDtoMapper } from './presenters/http/mappers/recording-template-default-dto.mapper';
import { RecordingTemplateDtoMapper } from './presenters/http/mappers/recording-template-dto.mapper';
import { RecordingTemplateDefaultsController } from './presenters/http/recording-template-defaults.controller';
import { RecordingTemplatesController } from './presenters/http/recording-templates.controller';

@Module({
  imports: [
    LocalRecordingTemplateRepositoryModule,
    ContextModule,
    PermissionsModule,
    TeamsApplicationModule,
    forwardRef(() => WorkspacesModule), // Templates → Workspaces → Threads → Recordings → Templates (circular)
    FeatureFlagsModule,
  ],
  providers: [
    RecordingTemplateAccessService,
    CreateRecordingTemplateUseCase,
    ListRecordingTemplatesUseCase,
    FindRecordingTemplateUseCase,
    FindUsableRecordingTemplateUseCase,
    FindManageableRecordingTemplatesUseCase,
    UpdateRecordingTemplateUseCase,
    DeleteRecordingTemplateUseCase,
    RecordingTemplateDefaultAccessService,
    ListRecordingTemplateDefaultsUseCase,
    GetEffectiveRecordingTemplateUseCase,
    SetRecordingTemplateDefaultUseCase,
    ClearRecordingTemplateDefaultUseCase,
    RecordingTemplateDtoMapper,
    RecordingTemplateDefaultDtoMapper,
  ],
  controllers: [
    RecordingTemplatesController,
    RecordingTemplateDefaultsController,
  ],
  exports: [
    FindUsableRecordingTemplateUseCase,
    FindManageableRecordingTemplatesUseCase,
  ],
})
export class RecordingTemplatesModule {}
