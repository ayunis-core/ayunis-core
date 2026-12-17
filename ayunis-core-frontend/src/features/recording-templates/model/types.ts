import type { RecordingTemplateResponseDto } from '@ayunis/api-client/schemas';
import type { OwnerSelection } from '@/features/resource-ownership';

export interface RecordingTemplateContent {
  name: string;
  instructions: string;
}

/** What a create or copy dialog submits: the content plus the chosen owner, if any. */
export type CreateRecordingTemplateSubmission = RecordingTemplateContent & {
  owner?: OwnerSelection;
};

/** A stored template: every template but the built-in one. */
export type OwnedRecordingTemplate = Omit<
  RecordingTemplateResponseDto,
  'ownerType'
> & {
  ownerType: Exclude<RecordingTemplateResponseDto['ownerType'], 'builtIn'>;
};

export function isOwnedRecordingTemplate(
  template: RecordingTemplateResponseDto,
): template is RecordingTemplateResponseDto & OwnedRecordingTemplate {
  return template.ownerType !== 'builtIn';
}
