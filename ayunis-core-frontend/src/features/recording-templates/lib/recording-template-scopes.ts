import type { RecordingTemplatesControllerFindAllParams } from '@/shared/api/schemas';

export const personalRecordingTemplateListParams = {
  ownerType: 'personal',
} as const satisfies RecordingTemplatesControllerFindAllParams;

export function workspaceRecordingTemplateListParams(
  workspaceId: string,
): RecordingTemplatesControllerFindAllParams {
  return { ownerType: 'workspace', workspaceId };
}
