import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrgSsoConnectionsRepository } from 'src/iam/sso/application/ports/org-sso-connections.repository.port';
import { OrgSsoConnectionMapper } from './mappers/org-sso-connection.mapper';
import { PostgresOrgSsoConnectionsRepository } from './org-sso-connections.repository';
import { OrgSsoConnectionRecord } from './schema/org-sso-connection.record';
import { OrgSsoEmailDomainRecord } from './schema/org-sso-email-domain.record';

@Module({
  imports: [
    TypeOrmModule.forFeature([OrgSsoConnectionRecord, OrgSsoEmailDomainRecord]),
  ],
  providers: [
    OrgSsoConnectionMapper,
    {
      provide: OrgSsoConnectionsRepository,
      useClass: PostgresOrgSsoConnectionsRepository,
    },
  ],
  exports: [OrgSsoConnectionsRepository],
})
export class OrgSsoConnectionsRepositoryModule {}
