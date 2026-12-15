import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AcademyModule } from 'src/domain/academy/academy.module';
import { AddonsModule } from 'src/iam/addons/addons.module';
import { UsersModule } from 'src/iam/users/users.module';

import { OrgAcademyAccessSettingsRecord } from './infrastructure/persistence/postgres/schema/org-academy-access-settings.record';
import { AcademyCertificateMemberView } from './infrastructure/persistence/postgres/schema/academy-certificate-member-view.record';
import { OrgAcademyAccessSettingsMapper } from './infrastructure/persistence/postgres/mappers/org-academy-access-settings.mapper';
import { OrgAcademyAccessSettingsRepository } from 'src/iam/academy-access/application/ports/org-academy-access-settings.repository.port';
import { PostgresOrgAcademyAccessSettingsRepository } from './infrastructure/persistence/postgres/org-academy-access-settings.repository';

import { GetOrgAcademyAccessSettingsUseCase } from './application/use-cases/get-org-academy-access-settings/get-org-academy-access-settings.use-case';
import { UpsertOrgAcademyAccessSettingsUseCase } from './application/use-cases/upsert-org-academy-access-settings/upsert-org-academy-access-settings.use-case';
import { EvaluateAcademyAccessUseCase } from './application/use-cases/evaluate-academy-access/evaluate-academy-access.use-case';
import { ListOrgCertificateStatusesUseCase } from './application/use-cases/list-org-certificate-statuses/list-org-certificate-statuses.use-case';
import { ExportOrgCertificateStatusesUseCase } from './application/use-cases/export-org-certificate-statuses/export-org-certificate-statuses.use-case';
import { GetOrgMemberCertificateUseCase } from './application/use-cases/get-org-member-certificate/get-org-member-certificate.use-case';
import { GetOrgMemberExternalTrainingUseCase } from 'src/iam/academy-access/application/use-cases/get-org-member-external-training/get-org-member-external-training.use-case';
import { RemoveOrgMemberExternalTrainingUseCase } from 'src/iam/academy-access/application/use-cases/remove-org-member-external-training/remove-org-member-external-training.use-case';
import { SetOrgMemberExternalTrainingUseCase } from 'src/iam/academy-access/application/use-cases/set-org-member-external-training/set-org-member-external-training.use-case';
import { CertificateStatusDtoMapper } from 'src/iam/academy-access/presenters/http/mappers/certificate-status-dto.mapper';
import { ExternalTrainingDtoMapper } from 'src/iam/academy-access/presenters/http/mappers/external-training-dto.mapper';
import { ImportOrgExternalTrainingUseCase } from 'src/iam/academy-access/application/use-cases/import-org-external-training/import-org-external-training.use-case';
import { OrgMemberResolver } from 'src/iam/academy-access/application/services/org-member-resolver.service';
import { OrgCertificateStatusesRepository } from 'src/iam/academy-access/application/ports/org-certificate-statuses.repository.port';
import { PostgresOrgCertificateStatusesRepository } from './infrastructure/persistence/postgres/org-certificate-statuses.repository';

import { AcademyCertificateGuard } from './application/guards/academy-certificate.guard';
import { AcademyAccessController } from './presenters/http/academy-access.controller';
import { OrgMemberExternalTrainingController } from './presenters/http/org-member-external-training.controller';
import { OrgExternalTrainingImportController } from 'src/iam/academy-access/presenters/http/org-external-training-import.controller';

/**
 * Owns the guard as well as the setting, mirroring IpAllowlistModule: the
 * module that has the data binds the guard, and IamModule owns the global
 * APP_GUARD registration and its ordering.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      OrgAcademyAccessSettingsRecord,
      AcademyCertificateMemberView,
    ]),
    AddonsModule,
    AcademyModule,
    UsersModule,
  ],
  controllers: [
    AcademyAccessController,
    OrgMemberExternalTrainingController,
    OrgExternalTrainingImportController,
  ],
  providers: [
    OrgAcademyAccessSettingsMapper,
    {
      provide: OrgAcademyAccessSettingsRepository,
      useClass: PostgresOrgAcademyAccessSettingsRepository,
    },
    GetOrgAcademyAccessSettingsUseCase,
    UpsertOrgAcademyAccessSettingsUseCase,
    EvaluateAcademyAccessUseCase,
    {
      provide: OrgCertificateStatusesRepository,
      useClass: PostgresOrgCertificateStatusesRepository,
    },
    ListOrgCertificateStatusesUseCase,
    ExportOrgCertificateStatusesUseCase,
    OrgMemberResolver,
    ExternalTrainingDtoMapper,
    CertificateStatusDtoMapper,
    GetOrgMemberCertificateUseCase,
    GetOrgMemberExternalTrainingUseCase,
    SetOrgMemberExternalTrainingUseCase,
    RemoveOrgMemberExternalTrainingUseCase,
    ImportOrgExternalTrainingUseCase,
    AcademyCertificateGuard,
  ],
  exports: [EvaluateAcademyAccessUseCase, AcademyCertificateGuard],
})
export class AcademyAccessModule {}
