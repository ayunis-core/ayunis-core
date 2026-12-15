import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import { OrgRecordingTemplate } from 'src/domain/recording-templates/domain/org-recording-template.entity';
import { PersonalRecordingTemplate } from 'src/domain/recording-templates/domain/personal-recording-template.entity';
import type { RecordingTemplate } from 'src/domain/recording-templates/domain/recording-template';
import { TeamRecordingTemplate } from 'src/domain/recording-templates/domain/team-recording-template.entity';
import { WorkspaceRecordingTemplate } from 'src/domain/recording-templates/domain/workspace-recording-template.entity';
import { RecordingTemplateRecord } from 'src/domain/recording-templates/infrastructure/persistence/local/schema/recording-template.record';

type Owner =
  | { type: 'user'; id: UUID }
  | { type: 'workspace'; id: UUID }
  | { type: 'team'; id: UUID }
  | { type: 'org' };

@Injectable()
export class RecordingTemplateMapper {
  toDomain(record: RecordingTemplateRecord): RecordingTemplate {
    const params = {
      id: record.id,
      orgId: record.orgId,
      name: record.name,
      instructions: record.instructions,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
    const owner = this.ownerOf(record);
    switch (owner.type) {
      case 'user':
        return new PersonalRecordingTemplate({ ...params, userId: owner.id });
      case 'workspace':
        return new WorkspaceRecordingTemplate({
          ...params,
          workspaceId: owner.id,
        });
      case 'team':
        return new TeamRecordingTemplate({ ...params, teamId: owner.id });
      case 'org':
        return new OrgRecordingTemplate(params);
    }
  }

  toRecord(template: RecordingTemplate): RecordingTemplateRecord {
    const record = new RecordingTemplateRecord();
    record.id = template.id;
    record.orgId = template.orgId;
    record.name = template.name;
    record.instructions = template.instructions;
    record.userId =
      template instanceof PersonalRecordingTemplate ? template.userId : null;
    record.workspaceId =
      template instanceof WorkspaceRecordingTemplate
        ? template.workspaceId
        : null;
    record.teamId =
      template instanceof TeamRecordingTemplate ? template.teamId : null;
    record.isOrgOwned = template instanceof OrgRecordingTemplate;
    record.createdAt = template.createdAt;
    record.updatedAt = template.updatedAt;
    return record;
  }

  private ownerOf(record: RecordingTemplateRecord): Owner {
    const owners: Owner[] = [
      ...(record.userId ? [{ type: 'user' as const, id: record.userId }] : []),
      ...(record.workspaceId
        ? [{ type: 'workspace' as const, id: record.workspaceId }]
        : []),
      ...(record.teamId ? [{ type: 'team' as const, id: record.teamId }] : []),
      ...(record.isOrgOwned ? [{ type: 'org' as const }] : []),
    ];
    if (owners.length !== 1) {
      throw new Error(`Recording template ${record.id} has invalid ownership`);
    }
    return owners[0];
  }
}
