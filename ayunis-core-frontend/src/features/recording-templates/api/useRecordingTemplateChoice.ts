import { useRecordingTemplateDefaultsControllerFindEffective } from '@ayunis/api-client/endpoints';
import type { RecordingTemplateResponseDto } from '@ayunis/api-client/schemas';
import type { CreationOwnerSelection } from '@/features/resource-ownership';
import { useUsableRecordingTemplates } from './useUsableRecordingTemplates';

/**
 * The templates a new meeting's first minutes can come from, and the one
 * they come from: the user's pick, else the owner's effective default (its
 * own, else the organisation's, else the built-in template). Until the user
 * picks one, the preselection follows the owner.
 */
export function useRecordingTemplateChoice({
  owner,
  picked,
  enabled = true,
}: Readonly<{
  owner: CreationOwnerSelection;
  /** Empty while the user has not picked a template. */
  picked: string;
  enabled?: boolean;
}>): {
  templates: RecordingTemplateResponseDto[];
  /** Undefined until the owner's default is known. */
  templateId: string | undefined;
  isLoading: boolean;
} {
  const effective = useRecordingTemplateDefaultsControllerFindEffective(owner, {
    query: { enabled },
  });
  const usable = useUsableRecordingTemplates(
    owner.ownerType === 'workspace' ? owner.workspaceId : undefined,
    enabled,
  );
  return {
    templates: usable.templates,
    templateId: picked || effective.data?.id,
    isLoading: usable.isLoading || effective.isLoading,
  };
}
