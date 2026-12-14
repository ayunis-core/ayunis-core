import { RevokeOrgSessionsUseCase } from 'src/iam/sessions/application/use-cases/revoke-org-sessions/revoke-org-sessions.use-case';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RefreshTokenRecord } from 'src/iam/sessions/infrastructure/persistence/local/schema/refresh-token.record';
import { LocalRefreshTokensRepository } from 'src/iam/sessions/infrastructure/persistence/local/local-refresh-tokens.repository';
import { RefreshTokensRepository } from 'src/iam/sessions/application/ports/refresh-tokens.repository.port';
import { RefreshTokenFactory } from './application/services/refresh-token.factory';
import { CreateSessionUseCase } from './application/use-cases/create-session/create-session.use-case';
import { RotateSessionUseCase } from './application/use-cases/rotate-session/rotate-session.use-case';
import { RevokeSessionFamilyUseCase } from './application/use-cases/revoke-session-family/revoke-session-family.use-case';
import { RevokeAllSessionsForUserUseCase } from './application/use-cases/revoke-all-sessions-for-user/revoke-all-sessions-for-user.use-case';
import { RevokeOtherSessionsForUserUseCase } from './application/use-cases/revoke-other-sessions-for-user/revoke-other-sessions-for-user.use-case';
import { SessionsCleanupTask } from './infrastructure/tasks/sessions-cleanup.task';
import { RevokeSessionsByZitadelSessionUseCase } from 'src/iam/sessions/application/use-cases/revoke-sessions-by-zitadel-session/revoke-sessions-by-zitadel-session.use-case';
import { RevokeSsoSessionsForUserUseCase } from 'src/iam/sessions/application/use-cases/revoke-sso-sessions-for-user/revoke-sso-sessions-for-user.use-case';
import { RevokePasswordSessionsForOrgUseCase } from 'src/iam/sessions/application/use-cases/revoke-password-sessions-for-org/revoke-password-sessions-for-org.use-case';
import { PrepareSessionRotationUseCase } from 'src/iam/sessions/application/use-cases/prepare-session-rotation/prepare-session-rotation.use-case';
import { ForkSessionUseCase } from 'src/iam/sessions/application/use-cases/fork-session/fork-session.use-case';

/**
 * Owns server-side refresh-token session state. Imports nothing from the users
 * or authentication Nest modules, so both can depend on this one without a
 * cycle. Session persistence may reference their TypeORM records for foreign
 * keys and set-based organization queries.
 */
@Module({
  imports: [TypeOrmModule.forFeature([RefreshTokenRecord])],
  providers: [
    {
      provide: RefreshTokensRepository,
      useClass: LocalRefreshTokensRepository,
    },
    RefreshTokenFactory,
    CreateSessionUseCase,
    PrepareSessionRotationUseCase,
    RotateSessionUseCase,
    ForkSessionUseCase,
    RevokeSessionFamilyUseCase,
    RevokeAllSessionsForUserUseCase,
    RevokeOtherSessionsForUserUseCase,
    RevokeSessionsByZitadelSessionUseCase,
    RevokeSsoSessionsForUserUseCase,
    RevokeOrgSessionsUseCase,
    RevokePasswordSessionsForOrgUseCase,
    SessionsCleanupTask,
  ],
  exports: [
    CreateSessionUseCase,
    PrepareSessionRotationUseCase,
    RotateSessionUseCase,
    ForkSessionUseCase,
    RevokeSessionFamilyUseCase,
    RevokeAllSessionsForUserUseCase,
    RevokeOtherSessionsForUserUseCase,
    RevokeSessionsByZitadelSessionUseCase,
    RevokeSsoSessionsForUserUseCase,
    RevokeOrgSessionsUseCase,
    RevokePasswordSessionsForOrgUseCase,
  ],
})
export class SessionsModule {}
