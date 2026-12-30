import { AssertOrgActiveUseCase } from 'src/iam/orgs/application/use-cases/assert-org-active/assert-org-active.use-case';
import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import { LocalPasswordLoginDisabledError } from 'src/iam/authentication/application/authentication.errors';
import { requiresPasswordLoginEnabled } from 'src/iam/authentication/domain/sign-in-method';
import { GetOrgAuthenticationPolicyQuery } from 'src/iam/sso/application/use-cases/get-org-authentication-policy/get-org-authentication-policy.query';
import { GetOrgAuthenticationPolicyUseCase } from 'src/iam/sso/application/use-cases/get-org-authentication-policy/get-org-authentication-policy.use-case';
import type { SessionAuthenticationMethod } from 'src/iam/sessions/domain/value-objects/session-authentication-method.enum';
import { FindUserByIdQuery } from 'src/iam/users/application/use-cases/find-user-by-id/find-user-by-id.query';
import { FindUserByIdUseCase } from 'src/iam/users/application/use-cases/find-user-by-id/find-user-by-id.use-case';
import type { User } from 'src/iam/users/domain/user.entity';

@Injectable()
export class LocalPasswordLoginPolicyService {
  constructor(
    private readonly getOrgAuthenticationPolicy: GetOrgAuthenticationPolicyUseCase,
    private readonly findUserById: FindUserByIdUseCase,
    private readonly assertOrgActive: AssertOrgActiveUseCase,
  ) {}

  async assertAllowedForOrg(
    orgId: UUID,
    authenticationMethod: SessionAuthenticationMethod,
  ): Promise<void> {
    await this.assertOrgActive.execute({ orgId });
    await this.assertMethodAllowed(
      authenticationMethod,
      new GetOrgAuthenticationPolicyQuery(orgId),
    );
  }

  async assertAllowedForUser(
    userId: UUID,
    authenticationMethod: SessionAuthenticationMethod,
  ): Promise<User> {
    const user = await this.findUserById.execute(new FindUserByIdQuery(userId));
    await this.assertAllowedForOrg(user.orgId, authenticationMethod);
    return user;
  }

  async assertSessionIssuanceAllowed(
    orgId: UUID,
    authenticationMethod: SessionAuthenticationMethod,
  ): Promise<number> {
    const org = await this.assertOrgActive.execute({
      orgId,
      lockForLifecycle: true,
    });
    await this.assertMethodAllowed(
      authenticationMethod,
      new GetOrgAuthenticationPolicyQuery(orgId, true),
    );
    return org.sessionVersion;
  }

  private async assertMethodAllowed(
    authenticationMethod: SessionAuthenticationMethod,
    policyQuery: GetOrgAuthenticationPolicyQuery,
  ): Promise<void> {
    if (!requiresPasswordLoginEnabled(authenticationMethod)) return;
    const policy = await this.getOrgAuthenticationPolicy.execute(policyQuery);
    if (!policy.localPasswordLoginEnabled) {
      throw new LocalPasswordLoginDisabledError();
    }
  }
}
