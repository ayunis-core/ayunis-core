import { useTranslation } from 'react-i18next';
import type {
  RecordingTemplateDefaultResponseDto,
  RecordingTemplateResponseDto,
} from '@ayunis/api-client/schemas';
import { Label } from '@ayunis/ui/components/label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@ayunis/ui/components/select';
import {
  appliedRecordingTemplateDefault,
  localizedRecordingTemplate,
} from '@/features/recording-templates';
import { useClearRecordingTemplateDefault } from '@/pages/recording-templates/api/useClearRecordingTemplateDefault';
import { useSetRecordingTemplateDefault } from '@/pages/recording-templates/api/useSetRecordingTemplateDefault';

const ORG_DEFAULT = 'org-default';

/**
 * The workspace's default for its managers: any of its own templates, an
 * organisation template or the built-in one, or the organisation's default.
 */
export function WorkspaceRecordingTemplateDefaultSelect({
  workspaceId,
  workspaceName,
  templates,
  orgTemplates,
  defaults,
}: Readonly<{
  workspaceId: string;
  workspaceName: string;
  templates: readonly RecordingTemplateResponseDto[];
  /** The built-in template and the organisation's templates. */
  orgTemplates: readonly RecordingTemplateResponseDto[];
  defaults: readonly RecordingTemplateDefaultResponseDto[];
}>) {
  const { t } = useTranslation('recording-templates');
  const { onValueChange, isPending } = useChangeWorkspaceDefault(workspaceId);
  const applied = appliedRecordingTemplateDefault(
    { ownerType: 'workspace', workspaceId },
    defaults,
  );

  return (
    <div className="flex items-center gap-2">
      <Label htmlFor="workspace-recording-template-default">
        {t('defaults.workspaceSelect.label')}
      </Label>
      <Select
        value={applied.source === 'owner' ? applied.template.id : ORG_DEFAULT}
        onValueChange={onValueChange}
        disabled={isPending}
      >
        <SelectTrigger
          id="workspace-recording-template-default"
          size="sm"
          data-testid="recording-template-default-select"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <OrgDefaultOption defaults={defaults} />
          <TemplateGroups
            workspaceName={workspaceName}
            templates={templates}
            orgTemplates={orgTemplates}
          />
        </SelectContent>
      </Select>
    </div>
  );
}

function OrgDefaultOption({
  defaults,
}: Readonly<{ defaults: readonly RecordingTemplateDefaultResponseDto[] }>) {
  const { t } = useTranslation('recording-templates');
  const { template } = appliedRecordingTemplateDefault(
    { ownerType: 'org' },
    defaults,
  );
  return (
    <SelectItem
      value={ORG_DEFAULT}
      data-testid="recording-template-default-select-option-org-default"
    >
      {t('defaults.workspaceSelect.orgDefault', {
        name: localizedRecordingTemplate(template, t).name,
      })}
    </SelectItem>
  );
}

function TemplateGroups({
  workspaceName,
  templates,
  orgTemplates,
}: Readonly<{
  workspaceName: string;
  templates: readonly RecordingTemplateResponseDto[];
  orgTemplates: readonly RecordingTemplateResponseDto[];
}>) {
  const { t } = useTranslation('recording-templates');
  const { t: tOwnership } = useTranslation('ownership');
  const groups = [
    { key: 'workspace', label: workspaceName, items: templates },
    {
      key: 'org',
      label: tOwnership('section.org'),
      items: orgTemplates.filter(({ ownerType }) => ownerType === 'org'),
    },
    {
      key: 'builtIn',
      label: t('builtIn.section'),
      items: orgTemplates.filter(({ ownerType }) => ownerType === 'builtIn'),
    },
  ].filter(({ items }) => items.length > 0);

  return groups.map((group) => (
    <SelectGroup key={group.key}>
      <SelectLabel>{group.label}</SelectLabel>
      {group.items.map((template) => (
        <SelectItem
          key={template.id}
          value={template.id}
          data-testid={`recording-template-default-select-option-${template.id}`}
        >
          {localizedRecordingTemplate(template, t).name}
        </SelectItem>
      ))}
    </SelectGroup>
  ));
}

function useChangeWorkspaceDefault(workspaceId: string) {
  const { setDefault, isSettingDefault } = useSetRecordingTemplateDefault();
  const { clearDefault, isClearingDefault } =
    useClearRecordingTemplateDefault();
  const owner = { ownerType: 'workspace', workspaceId } as const;
  return {
    onValueChange: (value: string) =>
      value === ORG_DEFAULT
        ? clearDefault(owner)
        : setDefault({ owner, templateId: value }),
    isPending: isSettingDefault || isClearingDefault,
  };
}
