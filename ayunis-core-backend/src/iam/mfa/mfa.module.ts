import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HashingModule } from 'src/iam/hashing/hashing.module';
import { UsersModule } from 'src/iam/users/users.module';
import { UserTotpRecord } from 'src/iam/mfa/infrastructure/persistence/local/schema/user-totp.record';
import { MfaRecoveryCodeRecord } from 'src/iam/mfa/infrastructure/persistence/local/schema/mfa-recovery-code.record';
import { OrgMfaRequirementRecord } from 'src/iam/mfa/infrastructure/persistence/local/schema/org-mfa-requirement.record';
import { UserTotpsRepository } from 'src/iam/mfa/application/ports/user-totps.repository.port';
import { LocalUserTotpsRepository } from 'src/iam/mfa/infrastructure/persistence/local/local-user-totps.repository';
import { MfaRecoveryCodesRepository } from 'src/iam/mfa/application/ports/mfa-recovery-codes.repository.port';
import { LocalMfaRecoveryCodesRepository } from 'src/iam/mfa/infrastructure/persistence/local/local-mfa-recovery-codes.repository';
import { OrgMfaRequirementsRepository } from 'src/iam/mfa/application/ports/org-mfa-requirements.repository.port';
import { LocalOrgMfaRequirementsRepository } from 'src/iam/mfa/infrastructure/persistence/local/local-org-mfa-requirements.repository';
import { TotpSecretEncryptionPort } from './application/ports/totp-secret-encryption.port';
import { TotpSecretEncryptionService } from 'src/iam/mfa/infrastructure/adapters/encryption/totp-secret-encryption.service';
import { TotpPort } from './application/ports/totp.port';
import { OtplibTotpAdapter } from 'src/iam/mfa/infrastructure/adapters/totp/otplib-totp.adapter';
import { SetupTotpUseCase } from './application/use-cases/setup-totp/setup-totp.use-case';
import { ConfirmTotpUseCase } from './application/use-cases/confirm-totp/confirm-totp.use-case';
import { GetMfaStatusUseCase } from './application/use-cases/get-mfa-status/get-mfa-status.use-case';
import { VerifyMfaCodeUseCase } from './application/use-cases/verify-mfa-code/verify-mfa-code.use-case';
import { DisableMfaUseCase } from './application/use-cases/disable-mfa/disable-mfa.use-case';
import { GetOrgMfaRequirementUseCase } from './application/use-cases/get-org-mfa-requirement/get-org-mfa-requirement.use-case';
import { UpsertOrgMfaRequirementUseCase } from './application/use-cases/upsert-org-mfa-requirement/upsert-org-mfa-requirement.use-case';
import { ResetUserMfaUseCase } from './application/use-cases/reset-user-mfa/reset-user-mfa.use-case';
import { CheckMfaLoginRequirementUseCase } from './application/use-cases/check-mfa-login-requirement/check-mfa-login-requirement.use-case';
import { MfaController } from './presenters/http/mfa.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      UserTotpRecord,
      MfaRecoveryCodeRecord,
      OrgMfaRequirementRecord,
    ]),
    HashingModule,
    UsersModule,
  ],
  controllers: [MfaController],
  providers: [
    {
      provide: UserTotpsRepository,
      useClass: LocalUserTotpsRepository,
    },
    {
      provide: MfaRecoveryCodesRepository,
      useClass: LocalMfaRecoveryCodesRepository,
    },
    {
      provide: OrgMfaRequirementsRepository,
      useClass: LocalOrgMfaRequirementsRepository,
    },
    {
      provide: TotpSecretEncryptionPort,
      useClass: TotpSecretEncryptionService,
    },
    {
      provide: TotpPort,
      useClass: OtplibTotpAdapter,
    },
    SetupTotpUseCase,
    ConfirmTotpUseCase,
    GetMfaStatusUseCase,
    VerifyMfaCodeUseCase,
    DisableMfaUseCase,
    GetOrgMfaRequirementUseCase,
    UpsertOrgMfaRequirementUseCase,
    ResetUserMfaUseCase,
    CheckMfaLoginRequirementUseCase,
  ],
  exports: [
    SetupTotpUseCase,
    ConfirmTotpUseCase,
    VerifyMfaCodeUseCase,
    CheckMfaLoginRequirementUseCase,
  ],
})
export class MfaModule {}
