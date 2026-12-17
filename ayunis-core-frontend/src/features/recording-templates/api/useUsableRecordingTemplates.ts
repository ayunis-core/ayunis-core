import { useRecordingTemplatesControllerFindAll } from '@ayunis/api-client/endpoints';
import type { RecordingTemplateResponseDto } from '@ayunis/api-client/schemas';
import {
  personalRecordingTemplateListParams,
  workspaceRecordingTemplateListParams,
} from '@/features/recording-templates/lib/recording-template-scopes';
import { isOwnedRecordingTemplate } from '@/features/recording-templates/model/types';

/**
 * The templates a meeting's minutes can be generated from: the built-in
 * template, then for a workspace meeting that workspace's templates, then the
 * user's personal, organisation and team templates. The backend applies the
 * same rule.
 */
export function useUsableRecordingTemplates(
  workspaceId: string | undefined,
  enabled = true,
): {
  templates: RecordingTemplateResponseDto[];
  isLoading: boolean;
} {
  const readable = useRecordingTemplatesControllerFindAll(
    personalRecordingTemplateListParams,
    { query: { enabled } },
  );
  const ofWorkspace = useRecordingTemplatesControllerFindAll(
    workspaceRecordingTemplateListParams(workspaceId ?? ''),
    { query: { enabled: enabled && workspaceId !== undefined } },
  );
  const personalScope = readable.data?.data ?? [];
  return {
    templates: [
      ...personalScope.filter(
        (template) => !isOwnedRecordingTemplate(template),
      ),
      ...(workspaceId === undefined ? [] : (ofWorkspace.data?.data ?? [])),
      ...personalScope.filter(isOwnedRecordingTemplate),
    ],
    isLoading:
      readable.isLoading ||
      (workspaceId !== undefined && ofWorkspace.isLoading),
  };
}
