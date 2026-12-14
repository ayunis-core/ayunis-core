import { Injectable, Logger } from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import { UsersRepository } from 'src/iam/users/application/ports/users.repository.port';
import { ResetPasswordCommand } from './reset-password.command';
import { InvalidTokenError } from 'src/iam/authentication/application/authentication.errors';
import { HashTextCommand } from 'src/iam/hashing/application/use-cases/hash-text/hash-text.command';
import { HashTextUseCase } from 'src/iam/hashing/application/use-cases/hash-text/hash-text.use-case';
import { PasswordSetTokenService } from 'src/iam/users/application/services/password-set-token.service';
import { PasswordSetTokensRepository } from 'src/iam/users/application/ports/password-set-tokens.repository.port';
import { UserUnexpectedError } from 'src/iam/users/application/users.errors';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { IsValidPasswordUseCase } from 'src/iam/users/application/use-cases/is-valid-password/is-valid-password.use-case';
import { IsValidPasswordQuery } from 'src/iam/users/application/use-cases/is-valid-password/is-valid-password.query';
import { InvalidPasswordError } from 'src/iam/authentication/application/authentication.errors';
import type { PasswordSetToken } from 'src/iam/users/domain/password-set-token.entity';
import { PasswordSetTokenPurpose } from 'src/iam/users/domain/value-objects/password-set-token-purpose.enum';
import { RevokeAllSessionsForUserUseCase } from 'src/iam/sessions/application/use-cases/revoke-all-sessions-for-user/revoke-all-sessions-for-user.use-case';
import { RevokeAllSessionsForUserCommand } from 'src/iam/sessions/application/use-cases/revoke-all-sessions-for-user/revoke-all-sessions-for-user.command';
import { GetOrgAuthenticationPolicyQuery } from 'src/iam/sso/application/use-cases/get-org-authentication-policy/get-org-authentication-policy.query';
import { GetOrgAuthenticationPolicyUseCase } from 'src/iam/sso/application/use-cases/get-org-authentication-policy/get-org-authentication-policy.use-case';
import type { User } from 'src/iam/users/domain/user.entity';

@Injectable()
export class ResetPasswordUseCase {
  private readonly logger = new Logger(ResetPasswordUseCase.name);

  constructor(
    private readonly passwordSetTokenService: PasswordSetTokenService,
    private readonly passwordSetTokensRepository: PasswordSetTokensRepository,
    private readonly hashTextUseCase: HashTextUseCase,
    private readonly isValidPasswordUseCase: IsValidPasswordUseCase,
    private readonly usersRepository: UsersRepository,
    private readonly revokeAllSessionsForUserUseCase: RevokeAllSessionsForUserUseCase,
    private readonly getOrgAuthenticationPolicy: GetOrgAuthenticationPolicyUseCase,
  ) {}

  @HandleUnexpectedErrors(UserUnexpectedError)
  async execute(command: ResetPasswordCommand): Promise<void> {
    this.logger.log({ hasToken: !!command.resetToken }, 'resetPassword');

    // Look up (read-only) before consuming, so a weak-password attempt does
    // not burn the link.
    const token = await this.passwordSetTokenService.findValid(
      command.resetToken,
    );

    this.assertPasswordsAcceptable(command);
    await this.assertPasswordStrength(command.newPassword, token.userId);

    const user = await this.usersRepository.findOneById(token.userId);
    if (!user) {
      this.logger.error(
        {
          userId: token.userId,
        },
        'User not found during password reset',
      );
      throw new InvalidTokenError('Invalid token - user not found');
    }
    if (
      token.purpose === PasswordSetTokenPurpose.RESET &&
      user.passwordHash === null
    ) {
      throw new InvalidTokenError('Invalid token');
    }
    await this.assertLocalPasswordLoginEnabled(user);
    const newHashedPassword = await this.hashTextUseCase.execute(
      new HashTextCommand(command.newPassword),
    );

    await this.persistPasswordAndRevokeSessions(user, token, newHashedPassword);

    this.logger.debug({ userId: user.id }, 'Password reset successfully');
  }

  @Transactional()
  private async persistPasswordAndRevokeSessions(
    user: User,
    token: PasswordSetToken,
    newHashedPassword: string,
  ): Promise<void> {
    await this.assertLocalPasswordLoginEnabled(user, true);
    await this.consumeToken(token);
    user.passwordHash = newHashedPassword;
    await this.usersRepository.update(user);
    // A reset happens while logged out (via an email link), so revoke every
    // session — any that survive would be an attacker's.
    await this.revokeAllSessionsForUserUseCase.execute(
      new RevokeAllSessionsForUserCommand(user.id),
    );
  }

  private async assertLocalPasswordLoginEnabled(
    user: User,
    lockForSessionIssuance = false,
  ): Promise<void> {
    const policy = await this.getOrgAuthenticationPolicy.execute(
      new GetOrgAuthenticationPolicyQuery(user.orgId, lockForSessionIssuance),
    );
    if (!policy.localPasswordLoginEnabled) {
      throw new InvalidTokenError('Invalid token');
    }
  }

  private assertPasswordsAcceptable(command: ResetPasswordCommand): void {
    if (command.newPassword !== command.newPasswordConfirmation) {
      this.logger.warn('Password confirmation mismatch');
      throw new InvalidPasswordError('Passwords do not match');
    }
  }

  private async assertPasswordStrength(
    password: string,
    userId: string,
  ): Promise<void> {
    const isValid = await this.isValidPasswordUseCase.execute(
      new IsValidPasswordQuery(password),
    );
    if (!isValid) {
      this.logger.warn(
        {
          userId,
        },
        'Password does not meet security requirements',
      );
      throw new InvalidPasswordError(
        'Password does not meet security requirements',
      );
    }
  }

  private async consumeToken(token: PasswordSetToken): Promise<void> {
    const consumed = await this.passwordSetTokensRepository.consume(
      token.id,
      new Date(),
    );
    if (!consumed) {
      this.logger.warn({ userId: token.userId }, 'Token already used');
      throw new InvalidTokenError('Token already used');
    }
  }
}
