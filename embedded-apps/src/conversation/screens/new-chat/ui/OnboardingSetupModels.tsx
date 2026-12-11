import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react';
import { Badge } from '@ayunis/ui/components/badge';
import { Button } from '@ayunis/ui/components/button';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemSeparator,
  ItemTitle,
} from '@ayunis/ui/components/item';
import { Switch } from '@ayunis/ui/components/switch';
import type {
  ChatOnboardingOrgSetup,
  ChatOnboardingSetupModel,
} from '@/conversation/shared/config/chat-config.ts';
import {
  ProviderFlag,
  stripProviderSuffix,
} from '@/conversation/features/model-presentation/index.ts';
import { useSetupAnswer } from '@/conversation/screens/new-chat/model/use-setup-answer.ts';
import { OnboardingSetupHeading } from '@/conversation/screens/new-chat/ui/OnboardingSetupHeading';

function ModelRow({
  model,
  checked,
  onCheckedChange,
}: Readonly<{
  model: ChatOnboardingSetupModel;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}>) {
  const { t } = useTranslation('chat');
  return (
    <Item size="sm" asChild>
      <label className={model.locked ? undefined : 'cursor-pointer'}>
        <ItemContent>
          <ItemTitle>
            <ProviderFlag provider={model.provider} className="size-3.5" />
            {stripProviderSuffix(model.name)}
            {model.locked && (
              <Badge variant="secondary">
                {t('newChat.onboardingWelcome.setup.models.default')}
              </Badge>
            )}
          </ItemTitle>
        </ItemContent>
        <ItemActions>
          <Switch
            checked={checked}
            disabled={model.locked}
            onCheckedChange={onCheckedChange}
            data-testid={`onboarding-setup-model-${model.id}`}
          />
        </ItemActions>
      </label>
    </Item>
  );
}

function ModelList({
  models,
  picked,
  onToggle,
}: Readonly<{
  models: readonly ChatOnboardingSetupModel[];
  picked: ReadonlySet<string>;
  onToggle: (id: string, checked: boolean) => void;
}>) {
  return (
    <div className="onboarding-curtain__models">
      <ItemGroup>
        {models.map((model, index) => (
          <Fragment key={model.id}>
            {index > 0 && <ItemSeparator />}
            <ModelRow
              model={model}
              checked={picked.has(model.id)}
              onCheckedChange={(checked) => onToggle(model.id, checked)}
            />
          </Fragment>
        ))}
      </ItemGroup>
    </div>
  );
}

function enabledIds(models: readonly ChatOnboardingSetupModel[] | null) {
  return new Set(models?.filter(({ enabled }) => enabled).map(({ id }) => id));
}

/** Starts from the enabled models once they have loaded. */
function usePickedModels(models: readonly ChatOnboardingSetupModel[] | null) {
  const [changed, setChanged] = useState<ReadonlySet<string> | null>(null);
  const picked = changed ?? enabledIds(models);
  function toggle(id: string, checked: boolean) {
    const next = new Set(picked);
    if (checked) next.add(id);
    else next.delete(id);
    setChanged(next);
  }
  return { picked, toggle };
}

/** The admin picks the models their organization can use. */
export function OnboardingSetupModels({
  setup,
  onDone,
}: Readonly<{ setup: ChatOnboardingOrgSetup; onDone: () => void }>) {
  const { t } = useTranslation('chat');
  const { picked, toggle } = usePickedModels(setup.models);
  const { saving, submit } = useSetupAnswer(setup.saveModels, onDone);
  return (
    <section className="onboarding-curtain__screen onboarding-curtain__setup">
      <OnboardingSetupHeading
        title={t('newChat.onboardingWelcome.setup.models.title')}
        description={t('newChat.onboardingWelcome.setup.models.description')}
      />
      {setup.models ? (
        <ModelList models={setup.models} picked={picked} onToggle={toggle} />
      ) : (
        <p className="onboarding-curtain__subtitle">
          {t('newChat.onboardingWelcome.setup.models.loading')}
        </p>
      )}
      <Button
        size="lg"
        disabled={picked.size === 0 || saving}
        onClick={() => submit([...picked])}
        data-testid="onboarding-setup-models-save"
      >
        {t('newChat.onboardingWelcome.setup.models.save', {
          count: picked.size,
        })}
        <ArrowRight />
      </Button>
    </section>
  );
}
