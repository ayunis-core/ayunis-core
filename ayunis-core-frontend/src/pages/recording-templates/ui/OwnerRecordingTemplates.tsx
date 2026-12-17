import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  RecordingTemplateDefaultResponseDto,
  RecordingTemplateResponseDto,
} from '@ayunis/api-client/schemas';
import { useMyPermissions, useMyTeams } from '@/features/permissions';
import {
  appliedRecordingTemplateDefault,
  isOwnedRecordingTemplate,
  recordingTemplateDefaultOwners,
} from '@/features/recording-templates';
import {
  OwnerSections,
  ownerKey,
  useResourceOwnership,
  type CreationOwnerSelection,
  type OwnerSectionOwner,
  type OwnerSelection,
} from '@/features/resource-ownership';
import { RecordingTemplateDefaultMenu } from './RecordingTemplateDefaultMenu';
import { RecordingTemplateListItem } from './RecordingTemplateListItem';

/**
 * The built-in template, then the personal, organisation and team templates.
 * Each template names the owners whose default it is.
 */
export function OwnerRecordingTemplates({
  templates,
  defaults,
}: Readonly<{
  templates: RecordingTemplateResponseDto[];
  defaults: RecordingTemplateDefaultResponseDto[];
}>) {
  const { owners, manageable, labelOf, badgeLabelOf } = useDefaultOwners();

  const renderItem = (template: RecordingTemplateResponseDto) => (
    <RecordingTemplateListItem
      key={template.id}
      template={template}
      defaultOf={owners
        .filter((owner) => isDefaultOf(owner, template, defaults))
        .map((owner) => ({
          key: ownerKey(owner),
          label: badgeLabelOf(owner),
        }))}
      actions={
        <RecordingTemplateDefaultMenu
          template={template}
          owners={recordingTemplateDefaultOwners(template, manageable)}
          defaults={defaults}
          labelOf={labelOf}
        />
      }
    />
  );

  return (
    <div className="space-y-6" data-testid="recording-templates-list">
      <BuiltInSection>
        {templates
          .filter((template) => !isOwnedRecordingTemplate(template))
          .map(renderItem)}
      </BuiltInSection>
      <OwnerSections
        items={templates.filter(isOwnedRecordingTemplate)}
        testIdPrefix="recording-templates"
        renderItem={renderItem}
      />
    </div>
  );
}

/**
 * Whether the owner's meetings start with the template: the organisation's
 * default also when nobody chose one, the other owners' only when they chose
 * it themselves rather than inheriting it.
 */
function isDefaultOf(
  owner: OwnerSectionOwner,
  template: RecordingTemplateResponseDto,
  defaults: readonly RecordingTemplateDefaultResponseDto[],
): boolean {
  const applied = appliedRecordingTemplateDefault(owner, defaults);
  const isOwn =
    applied.source === 'owner' ||
    (owner.ownerType === 'org' && applied.source === 'builtIn');
  return isOwn && applied.template.id === template.id;
}

function BuiltInSection({ children }: Readonly<{ children: ReactNode }>) {
  const { t } = useTranslation('recording-templates');
  return (
    <section
      className="space-y-3"
      data-testid="recording-templates-section-builtIn"
    >
      <h2 className="text-sm font-medium text-muted-foreground">
        {t('builtIn.section')}
      </h2>
      {children}
    </section>
  );
}

/** The user's owners and those whose defaults the user manages. */
function useDefaultOwners() {
  const { t } = useTranslation('ownership');
  const { can } = useMyPermissions();
  const { teams } = useMyTeams();
  const ownership = useResourceOwnership('recording');
  const manageable: OwnerSelection[] = can('manage_recordings')
    ? ownership.options.map(({ selection }) => selection)
    : [];
  const owners: OwnerSectionOwner[] = [
    { ownerType: 'personal' },
    { ownerType: 'org' },
    ...teams.map(({ id }) => ({ ownerType: 'team', teamId: id }) as const),
  ];
  const labelOf = (owner: CreationOwnerSelection) =>
    owner.ownerType === 'workspace' ? '' : ownership.labelOf(owner);
  const badgeLabelOf = (owner: OwnerSectionOwner) =>
    owner.ownerType === 'personal'
      ? t('section.personal')
      : ownership.labelOf(owner);
  return { owners, manageable, labelOf, badgeLabelOf };
}
