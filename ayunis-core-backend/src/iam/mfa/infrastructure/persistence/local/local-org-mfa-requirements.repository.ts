import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { UUID } from 'crypto';
import { OrgMfaRequirementsRepository } from 'src/iam/mfa/application/ports/org-mfa-requirements.repository.port';
import { OrgMfaRequirement } from 'src/iam/mfa/domain/org-mfa-requirement.entity';
import { OrgMfaRequirementRecord } from 'src/iam/mfa/infrastructure/persistence/local/schema/org-mfa-requirement.record';
import { OrgMfaRequirementMapper } from 'src/iam/mfa/infrastructure/persistence/local/mappers/org-mfa-requirement.mapper';

@Injectable()
export class LocalOrgMfaRequirementsRepository extends OrgMfaRequirementsRepository {
  constructor(
    @InjectRepository(OrgMfaRequirementRecord)
    private readonly repository: Repository<OrgMfaRequirementRecord>,
  ) {
    super();
  }

  async findByOrgId(orgId: UUID): Promise<OrgMfaRequirement | null> {
    const record = await this.repository.findOne({ where: { orgId } });
    return record ? OrgMfaRequirementMapper.toDomain(record) : null;
  }

  async upsert(requirement: OrgMfaRequirement): Promise<OrgMfaRequirement> {
    const saved = await this.repository.save(
      OrgMfaRequirementMapper.toRecord(requirement),
    );
    return OrgMfaRequirementMapper.toDomain(saved);
  }
}
