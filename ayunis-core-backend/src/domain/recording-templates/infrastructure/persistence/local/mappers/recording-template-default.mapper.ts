import { Injectable } from '@nestjs/common';
import {
  BUILT_IN_RECORDING_TEMPLATE,
  BUILT_IN_RECORDING_TEMPLATE_ID,
} from 'src/domain/recording-templates/domain/built-in-recording-template';
import type {
  RecordingTemplateDefault,
  RecordingTemplateDefaultOwner,
  ResolvedRecordingTemplateDefault,
} from 'src/domain/recording-templates/domain/recording-template-default.entity';
import type { RecordingTemplateDefaultRecord } from 'src/domain/recording-templates/infrastructure/persistence/local/schema/recording-template-default.record';
import { RecordingTemplateMapper } from './recording-template.mapper';

type OwnerColumns = Pick<
  RecordingTemplateDefaultRecord,
  'userId' | 'workspaceId' | 'teamId' | 'isOrgOwned'
>;

@Injectable()
export class RecordingTemplateDefaultMapper {
  constructor(private readonly templateMapper: RecordingTemplateMapper) {}

  /**
   * The default with its template, or null when the record's template was
   * not loaded because the reader cannot read it.
   */
  toResolved(
    record: RecordingTemplateDefaultRecord,
  ): ResolvedRecordingTemplateDefault | null {
    const owner = this.ownerOf(record);
    if (record.templateId === null) {
      return { owner, template: BUILT_IN_RECORDING_TEMPLATE };
    }
    return record.template
      ? { owner, template: this.templateMapper.toDomain(record.template) }
      : null;
  }

  toRecordValues(
    templateDefault: RecordingTemplateDefault,
  ): Pick<RecordingTemplateDefaultRecord, 'id' | 'orgId' | 'templateId'> &
    OwnerColumns {
    return {
      id: templateDefault.id,
      orgId: templateDefault.orgId,
      ...this.ownerColumns(templateDefault.owner),
      templateId:
        templateDefault.templateId === BUILT_IN_RECORDING_TEMPLATE_ID
          ? null
          : templateDefault.templateId,
    };
  }

  private ownerColumns(owner: RecordingTemplateDefaultOwner): OwnerColumns {
    return {
      userId: owner.type === 'personal' ? owner.userId : null,
      workspaceId: owner.type === 'workspace' ? owner.workspaceId : null,
      teamId: owner.type === 'team' ? owner.teamId : null,
      isOrgOwned: owner.type === 'org',
    };
  }

  private ownerOf(
    record: RecordingTemplateDefaultRecord,
  ): RecordingTemplateDefaultOwner {
    if (record.userId) return { type: 'personal', userId: record.userId };
    if (record.workspaceId) {
      return { type: 'workspace', workspaceId: record.workspaceId };
    }
    if (record.teamId) return { type: 'team', teamId: record.teamId };
    return { type: 'org', orgId: record.orgId };
  }
}
