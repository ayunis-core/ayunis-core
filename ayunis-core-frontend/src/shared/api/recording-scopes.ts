import type { RecordingsControllerFindAllParams } from '@/shared/api/schemas';

export const personalRecordingListParams = {
  ownerType: 'personal',
} as const satisfies RecordingsControllerFindAllParams;

export function workspaceRecordingListParams(
  workspaceId: string,
): RecordingsControllerFindAllParams {
  return { ownerType: 'workspace', workspaceId };
}
