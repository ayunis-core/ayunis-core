import { TeamsApplicationModule } from 'src/iam/teams/teams-application.module';
import { forwardRef, Module } from '@nestjs/common';
import { UsersRepository } from 'src/iam/users/application/ports/users.repository.port';
import { UsersExportRepository } from 'src/iam/users/application/ports/users-export.repository.port';
import { LocalUsersRepository } from 'src/iam/users/infrastructure/persistence/local/local-users.repository';
import { LocalUsersExportRepository } from 'src/iam/users/infrastructure/persistence/local/local-users-export.repository';
import { OrgMembersExportRepository } from 'src/iam/users/application/ports/org-members-export.repository.port';
import { LocalOrgMembersExportRepository } from 'src/iam/users/infrastructure/persistence/local/local-org-members-export.repository';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserRecord } from 'src/iam/users/infrastructure/persistence/local/schema/user.record';
import { PasswordSetTokenRecord } from 'src/iam/users/infrastructure/persistence/local/schema/password-set-token.record';
import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { HashingModule } from 'src/iam/hashing/hashing.module';
import { JwtConfigModule } from 'src/iam/authentication/jwt.module';
import { EmailsModule } from 'src/common/emails/emails.module';
import { EmailTemplatesModule } from 'src/common/email-templates/email-templates.module';

// Import use cases
import { FindUserByIdUseCase } from './application/use-cases/find-user-by-id/find-user-by-id.use-case';
import { FindUsersByIdsUseCase } from './application/use-cases/find-users-by-ids/find-users-by-ids.use-case';
import { SearchOrgUsersUseCase } from './application/use-cases/search-org-users/search-org-users.use-case';
import { FindUsersByOrgIdUseCase } from './application/use-cases/find-users-by-org-id/find-users-by-org-id.use-case';
import { DeleteUserUseCase } from './application/use-cases/delete-user/delete-user.use-case';
import { UpdateUserRoleUseCase } from './application/use-cases/update-user-role/update-user-role.use-case';
import { CreateUserUseCase } from './application/use-cases/create-user/create-user.use-case';
import { CreateAdminUserUseCase } from './application/use-cases/create-admin-user/create-admin-user.use-case';
import { CreateRegularUserUseCase } from './application/use-cases/create-regular-user/create-regular-user.use-case';
import { ValidateUserUseCase } from './application/use-cases/validate-user/validate-user.use-case';
import { IsValidPasswordUseCase } from './application/use-cases/is-valid-password/is-valid-password.use-case';
import { UpdateUserNameUseCase } from './application/use-cases/update-user-name/update-user-name.use-case';
import { AdminUpdateUserUseCase } from './application/use-cases/admin-update-user/admin-update-user.use-case';
import { UpdatePasswordUseCase } from './application/use-cases/update-password/update-password.use-case';
import { ConfirmEmailUseCase } from './application/use-cases/confirm-email/confirm-email.use-case';
import { ResendEmailConfirmationUseCase } from './application/use-cases/resend-email-confirmation/resend-email-confirmation.use-case';
import { EmailConfirmationJwtService } from './application/services/email-confirmation-jwt.service';

// Import controllers and mappers
import { UserController } from './presenters/http/user.controller';
import { UserPasswordResetController } from './presenters/http/user-password-reset.controller';
import { AdminUserController } from './presenters/http/admin-user.controller';
import { UserResponseDtoMapper } from './presenters/http/mappers/user-response-dto.mapper';
import { SuperAdminUserResponseDtoMapper } from './presenters/http/mappers/super-admin-user-response-dto.mapper';
import { SendConfirmationEmailUseCase } from './application/use-cases/send-confirmation-email/send-confirmation-email.use-case';
import { TriggerPasswordResetUseCase } from './application/use-cases/trigger-password-reset/trigger-password-reset.use-case';
import { ResetPasswordUseCase } from './application/use-cases/reset-password/reset-password.use-case';
import { ValidatePasswordResetTokenUseCase } from './application/use-cases/validate-password-reset-token/validate-password-reset-token.use-case';
import { SendPasswordResetEmailUseCase } from './application/use-cases/send-password-reset-email/send-password-reset-email.use-case';
import { PasswordSetTokenService } from './application/services/password-set-token.service';
import { PasswordSetTokensRepository } from 'src/iam/users/application/ports/password-set-tokens.repository.port';
import { LocalPasswordSetTokensRepository } from 'src/iam/users/infrastructure/persistence/local/local-password-set-tokens.repository';
import { PasswordSetTokenCleanupTask } from './infrastructure/tasks/password-set-token-cleanup.task';
import { FindUserByEmailUseCase } from './application/use-cases/find-user-by-email/find-user-by-email.use-case';
import { FindAllUserIdsByOrgIdUseCase } from './application/use-cases/find-all-user-ids-by-org-id/find-all-user-ids-by-org-id.use-case';
import { AdminTriggerPasswordResetUseCase } from './application/use-cases/admin-trigger-password-reset/admin-trigger-password-reset.use-case';
import { SuperAdminTriggerPasswordResetUseCase } from './application/use-cases/super-admin-trigger-password-reset/super-admin-trigger-password-reset.use-case';
import { InvitesModule } from 'src/iam/invites/invites.module';
import { OrgsModule } from 'src/iam/orgs/orgs.module';
import { SessionsModule } from 'src/iam/sessions/sessions.module';
import { PermissionsModule } from 'src/iam/permissions/permissions.module';
import { SendSetInitialPasswordEmailUseCase } from './application/use-cases/send-set-initial-password-email/send-set-initial-password-email.use-case';
import { TriggerSetInitialPasswordUseCase } from './application/use-cases/trigger-set-initial-password/trigger-set-initial-password.use-case';
import { SuperAdminUsersController } from './presenters/http/super-admin-users.controller';
import { SuperAdminUserExportsController } from './presenters/http/super-admin-user-exports.controller';
import { SuperAdminManagementController } from './presenters/http/super-admin-management.controller';
import { FindSuperAdminsUseCase } from './application/use-cases/find-super-admins/find-super-admins.use-case';
import { GetOrgAdminsUseCase } from './application/use-cases/get-org-admins/get-org-admins.use-case';
import { PromoteToSuperAdminUseCase } from './application/use-cases/promote-to-super-admin/promote-to-super-admin.use-case';
import { DemoteFromSuperAdminUseCase } from './application/use-cases/demote-from-super-admin/demote-from-super-admin.use-case';
import { ExportUsersUseCase } from './application/use-cases/export-users/export-users.use-case';
import { ExportOrgMembersUseCase } from 'src/iam/users/application/use-cases/export-org-members/export-org-members.use-case';
import { AdminUserExportsController } from 'src/iam/users/presenters/http/admin-user-exports.controller';
import { SuperAdminFindAllUsersUseCase } from './application/use-cases/super-admin-find-all-users/super-admin-find-all-users.use-case';
import { SuperAdminUserListItemResponseDtoMapper } from './presenters/http/mappers/super-admin-user-list-item-response-dto.mapper';
import { SuperAdminUserListController } from './presenters/http/super-admin-user-list.controller';
import { CreateFederatedUserUseCase } from 'src/iam/users/application/use-cases/create-federated-user/create-federated-user.use-case';
import { UserCountsRepository } from 'src/iam/users/application/ports/user-counts.repository.port';
import { LocalUserCountsRepository } from 'src/iam/users/infrastructure/persistence/local/local-user-counts.repository';
import { CountUsersByOrgIdUseCase } from 'src/iam/users/application/use-cases/count-users-by-org-id/count-users-by-org-id.use-case';
import { FindUsersByEmailsUseCase } from 'src/iam/users/application/use-cases/find-users-by-emails/find-users-by-emails.use-case';
import { UserCreatedEventPublisher } from 'src/iam/users/application/services/user-created-event-publisher.service';
import { AuthorizeUserLoginUseCase } from 'src/iam/users/application/use-cases/authorize-user-login/authorize-user-login.use-case';
import { UnlockUserAccountUseCase } from 'src/iam/users/application/use-cases/unlock-user-account/unlock-user-account.use-case';
import { AdminUserAccountLockController } from 'src/iam/users/presenters/http/admin-user-account-lock.controller';
import { SsoConnectionPolicyModule } from 'src/iam/sso/sso-connection-policy.module';
import { VerifyUserEmailUseCase } from 'src/iam/users/application/use-cases/verify-user-email/verify-user-email.use-case';
import { HasPasswordlessUsersByOrgIdUseCase } from 'src/iam/users/application/use-cases/has-passwordless-users-by-org-id/has-passwordless-users-by-org-id.use-case';
import { UserUpdatedEventPublisher } from 'src/iam/users/application/services/user-updated-event-publisher.service';
import { PublishUserCreatedUseCase } from 'src/iam/users/application/use-cases/publish-user-created/publish-user-created.use-case';
import { PublishUserUpdatedUseCase } from 'src/iam/users/application/use-cases/publish-user-updated/publish-user-updated.use-case';
import { HasUsersOutsideOrgWithEmailDomainsUseCase } from 'src/iam/users/application/use-cases/has-users-outside-org-with-email-domains/has-users-outside-org-with-email-domains.use-case';

@Module({
  imports: [
    forwardRef(() => TeamsApplicationModule),
    TypeOrmModule.forFeature([UserRecord, PasswordSetTokenRecord]),
    InvitesModule,
    OrgsModule,
    SessionsModule,
    PermissionsModule,
    HashingModule,
    EmailsModule,
    EmailTemplatesModule,
    JwtConfigModule,
    SsoConnectionPolicyModule,
  ],
  controllers: [
    UserController,
    UserPasswordResetController,
    AdminUserController,
    AdminUserExportsController,
    SuperAdminUsersController,
    SuperAdminUserListController,
    SuperAdminUserExportsController,
    SuperAdminManagementController,
    AdminUserAccountLockController,
  ],
  providers: [
    {
      provide: UsersRepository,
      useFactory: (txHost: TransactionHost<TransactionalAdapterTypeOrm>) => {
        // FUTURE: Implement cloud users repository when auth.provider === AuthProvider.CLOUD
        return new LocalUsersRepository(txHost);
      },
      inject: [TransactionHost],
    },
    {
      provide: UsersExportRepository,
      useClass: LocalUsersExportRepository,
    },
    {
      provide: OrgMembersExportRepository,
      useClass: LocalOrgMembersExportRepository,
    },
    {
      provide: UserCountsRepository,
      useClass: LocalUserCountsRepository,
    },
    // Use cases
    FindUserByIdUseCase,
    FindUsersByIdsUseCase,
    SearchOrgUsersUseCase,
    FindUsersByOrgIdUseCase,
    DeleteUserUseCase,
    UpdateUserRoleUseCase,
    CreateUserUseCase,
    CreateAdminUserUseCase,
    CreateRegularUserUseCase,
    CreateFederatedUserUseCase,
    CountUsersByOrgIdUseCase,
    FindUsersByEmailsUseCase,
    UserCreatedEventPublisher,
    UserUpdatedEventPublisher,
    PublishUserCreatedUseCase,
    PublishUserUpdatedUseCase,
    ValidateUserUseCase,
    IsValidPasswordUseCase,
    UpdateUserNameUseCase,
    AdminUpdateUserUseCase,
    UpdatePasswordUseCase,
    ConfirmEmailUseCase,
    ResendEmailConfirmationUseCase,
    SendConfirmationEmailUseCase,
    TriggerPasswordResetUseCase,
    PasswordSetTokenService,
    {
      provide: PasswordSetTokensRepository,
      useClass: LocalPasswordSetTokensRepository,
    },
    PasswordSetTokenCleanupTask,
    SendPasswordResetEmailUseCase,
    ResetPasswordUseCase,
    ValidatePasswordResetTokenUseCase,
    FindUserByEmailUseCase,
    FindAllUserIdsByOrgIdUseCase,
    AdminTriggerPasswordResetUseCase,
    SuperAdminTriggerPasswordResetUseCase,
    SendSetInitialPasswordEmailUseCase,
    TriggerSetInitialPasswordUseCase,
    FindSuperAdminsUseCase,
    GetOrgAdminsUseCase,
    PromoteToSuperAdminUseCase,
    DemoteFromSuperAdminUseCase,
    ExportUsersUseCase,
    ExportOrgMembersUseCase,
    SuperAdminFindAllUsersUseCase,
    AuthorizeUserLoginUseCase,
    UnlockUserAccountUseCase,
    VerifyUserEmailUseCase,
    HasPasswordlessUsersByOrgIdUseCase,
    HasUsersOutsideOrgWithEmailDomainsUseCase,
    // Services
    EmailConfirmationJwtService,
    // Mappers
    UserResponseDtoMapper,
    SuperAdminUserResponseDtoMapper,
    SuperAdminUserListItemResponseDtoMapper,
  ],
  exports: [
    CreateUserUseCase,
    CreateAdminUserUseCase,
    CreateRegularUserUseCase,
    CreateFederatedUserUseCase,
    CountUsersByOrgIdUseCase,
    FindUsersByEmailsUseCase,
    PublishUserCreatedUseCase,
    PublishUserUpdatedUseCase,
    SendConfirmationEmailUseCase,
    ValidateUserUseCase,
    FindUserByIdUseCase,
    FindUsersByIdsUseCase,
    SearchOrgUsersUseCase,
    FindUsersByOrgIdUseCase,
    IsValidPasswordUseCase,
    FindUserByEmailUseCase,
    FindAllUserIdsByOrgIdUseCase,
    GetOrgAdminsUseCase,
    AuthorizeUserLoginUseCase,
    VerifyUserEmailUseCase,
    HasPasswordlessUsersByOrgIdUseCase,
    HasUsersOutsideOrgWithEmailDomainsUseCase,
  ],
})
export class UsersModule {}
