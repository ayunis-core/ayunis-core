import { useTranslation } from 'react-i18next';
import { Check, Ellipsis } from 'lucide-react';
import type {
  RecordingTemplateDefaultResponseDto,
  RecordingTemplateResponseDto,
} from '@ayunis/api-client/schemas';
import { Button } from '@ayunis/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@ayunis/ui/components/dropdown-menu';
import { appliedRecordingTemplateDefault } from '@/features/recording-templates';
import {
  ownerKey,
  type CreationOwnerSelection,
} from '@/features/resource-ownership';
import { useSetRecordingTemplateDefault } from '@/pages/recording-templates/api/useSetRecordingTemplateDefault';

/** "Set as default" for each owner the template may be the default of. */
export function RecordingTemplateDefaultMenu({
  template,
  owners,
  defaults,
  labelOf,
}: Readonly<{
  template: RecordingTemplateResponseDto;
  owners: readonly CreationOwnerSelection[];
  defaults: readonly RecordingTemplateDefaultResponseDto[];
  labelOf: (owner: CreationOwnerSelection) => string;
}>) {
  const { t } = useTranslation('recording-templates');
  const { setDefault, isSettingDefault } = useSetRecordingTemplateDefault();
  if (owners.length === 0) return null;

  const isDefaultOf = (owner: CreationOwnerSelection) => {
    const applied = appliedRecordingTemplateDefault(owner, defaults);
    return applied.source === 'owner' && applied.template.id === template.id;
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t('defaults.menu.trigger')}
          data-testid={`recording-template-menu-${template.id}`}
        >
          <Ellipsis />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>{t('defaults.menu.label')}</DropdownMenuLabel>
        {owners.map((owner) => {
          const isDefault = isDefaultOf(owner);
          return (
            <DropdownMenuItem
              key={ownerKey(owner)}
              disabled={isDefault || isSettingDefault}
              onClick={() => setDefault({ owner, templateId: template.id })}
              data-testid={`recording-template-set-default-${ownerKey(owner).replace(':', '-')}`}
            >
              {labelOf(owner)}
              {isDefault ? <Check className="ml-auto" /> : null}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
