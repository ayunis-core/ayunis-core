import { Module } from '@nestjs/common';
import { GetOrgAuthenticationPolicyUseCase } from 'src/iam/sso/application/use-cases/get-org-authentication-policy/get-org-authentication-policy.use-case';
import { OrgSsoConnectionsRepositoryModule } from 'src/iam/sso/infrastructure/persistence/postgres/org-sso-connections-repository.module';

@Module({
  imports: [OrgSsoConnectionsRepositoryModule],
  providers: [GetOrgAuthenticationPolicyUseCase],
  exports: [GetOrgAuthenticationPolicyUseCase],
})
export class SsoConnectionPolicyModule {}
