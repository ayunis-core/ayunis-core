import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { GetAcademyCertificateUseCase } from 'src/domain/academy/application/use-cases/get-academy-certificate/get-academy-certificate.use-case';
import type { AcademyCertificateFile } from 'src/domain/academy/application/use-cases/get-academy-certificate/get-academy-certificate.use-case';
import { GetAcademyCertificateQuery } from 'src/domain/academy/application/use-cases/get-academy-certificate/get-academy-certificate.query';
import { UnexpectedAcademyAccessError } from 'src/iam/academy-access/application/academy-access.errors';
import { OrgMemberResolver } from 'src/iam/academy-access/application/services/org-member-resolver.service';
import { GetOrgMemberCertificateQuery } from './get-org-member-certificate.query';

/**
 * The Teilnahmebestätigung of one member, for an admin of the same org. The
 * PDF itself comes from the academy's own use case, so an admin downloads
 * exactly what the member would.
 */
@Injectable()
export class GetOrgMemberCertificateUseCase {
  private readonly logger = new Logger(GetOrgMemberCertificateUseCase.name);

  constructor(
    private readonly orgMemberResolver: OrgMemberResolver,
    private readonly getAcademyCertificateUseCase: GetAcademyCertificateUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedAcademyAccessError)
  async execute(
    query: GetOrgMemberCertificateQuery,
  ): Promise<AcademyCertificateFile> {
    this.logger.log(
      { orgId: query.orgId, userId: query.userId },
      'Getting org member certificate',
    );

    const member = await this.orgMemberResolver.requireMember(query);

    return this.getAcademyCertificateUseCase.execute(
      new GetAcademyCertificateQuery({ userId: member.id }),
    );
  }
}
