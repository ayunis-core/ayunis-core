import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedAuthenticationError } from 'src/iam/authentication/application/authentication.errors';
import { LocalPasswordLoginPolicyService } from 'src/iam/authentication/application/services/local-password-login-policy.service';
import type { User } from 'src/iam/users/domain/user.entity';
import { AuthorizeMfaPendingLoginQuery } from './authorize-mfa-pending-login.query';

@Injectable()
export class AuthorizeMfaPendingLoginUseCase {
  private readonly logger = new Logger(AuthorizeMfaPendingLoginUseCase.name);

  constructor(
    private readonly localPasswordLoginPolicy: LocalPasswordLoginPolicyService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedAuthenticationError)
  async execute(query: AuthorizeMfaPendingLoginQuery): Promise<User> {
    this.logger.log({ userId: query.userId }, 'authorizeMfaPendingLogin');
    return this.localPasswordLoginPolicy.assertAllowedForUser(
      query.userId,
      query.authenticationMethod,
    );
  }
}
