import { useController, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Pin } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import { ItemGroup } from '@ayunis/ui/components/item';
import { Switch } from '@ayunis/ui/components/switch';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@ayunis/ui/components/tooltip';
import { SkillListItem } from '@/shared/ui/skill-list-item';
import { SkillCreateDialog } from '@/widgets/resource-create-dialog';
import { SkillPropertiesCard } from '@/widgets/resource-properties-card';
import type { BotSettings } from '@/pages/admin-settings/chatbots-settings/model/chatbots';
import type { Skill } from '@/pages/admin-settings/chatbots-settings/model/resources';
import { DeleteResource, ResourceBack, ResourceEmpty } from './BotResources';
import { useResourceList } from '@/pages/admin-settings/chatbots-settings/model/useResourceList';

export function BotSkillsTab() {
  const { t } = useTranslation('workspace');
  const { control } = useFormContext<BotSettings>();
  const { field } = useController({ control, name: 'skills' });
  const { selected, open, add, update, remove } = useResourceList(
    field.value,
    field.onChange,
  );
  if (selected)
    return (
      <section className="space-y-4">
        <ResourceBack tab="skills" onBack={() => open(undefined)} />
        <SkillPropertiesCard
          key={JSON.stringify(selected)}
          skill={{
            name: selected.name,
            shortDescription: selected.shortDescription,
            instructions: selected.instructions,
          }}
          onUpdate={(data) => Promise.resolve(update(selected.id, data))}
        />
      </section>
    );
  return (
    <section className="space-y-3">
      <div className="flex justify-end">
        <SkillCreateDialog
          buttonText={t('context.skills.create')}
          buttonTestId="bot-skill-create"
          onCreate={({ name, shortDescription, instructions }) =>
            Promise.resolve(
              add({
                id: crypto.randomUUID(),
                name,
                shortDescription,
                instructions,
                active: true,
                pinned: false,
              }),
            )
          }
        />
      </div>
      {!field.value.length && <ResourceEmpty tab="skills" />}
      <ItemGroup className="gap-2">
        {field.value.map((skill) => (
          <SkillListItem
            key={skill.id}
            title={skill.name}
            description={skill.shortDescription}
            onClick={() => open(skill.id)}
            actions={
              <>
                <SkillActions
                  skill={skill}
                  onUpdate={(changes) => update(skill.id, changes)}
                />
                <DeleteResource
                  tab="skills"
                  name={skill.name}
                  onDelete={() => remove(skill.id)}
                />
              </>
            }
          />
        ))}
      </ItemGroup>
    </section>
  );
}

function SkillActions({
  skill,
  onUpdate,
}: Readonly<{ skill: Skill; onUpdate: (data: Partial<Skill>) => void }>) {
  const { t } = useTranslation('skills');
  const label = t(skill.pinned ? 'card.unpinLabel' : 'card.pinLabel');
  return (
    <>
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">
          {t(skill.active ? 'card.activeLabel' : 'card.inactiveLabel')}
        </span>
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="inline-flex">
              <Switch
                aria-label={skill.name}
                checked={skill.active}
                onCheckedChange={(active) =>
                  onUpdate({ active, pinned: active && skill.pinned })
                }
              />
            </span>
          </TooltipTrigger>
          <TooltipContent className="max-w-xs">
            {t('card.activeTooltip')}
          </TooltipContent>
        </Tooltip>
      </div>
      {skill.active && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label={label}
              onClick={() => onUpdate({ pinned: !skill.pinned })}
            >
              <Pin className={skill.pinned ? 'fill-current' : ''} />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{label}</TooltipContent>
        </Tooltip>
      )}
    </>
  );
}
