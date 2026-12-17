import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { getModeFromValue } from '@ayunis/chat/model-presentation';
import { ArrowRight } from 'lucide-react';
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@ayunis/ui/components/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@ayunis/ui/components/select';
import {
  FormField,
  FormItem,
  FormLabel,
  FormControl,
} from '@ayunis/ui/components/form';
import { useLanguageModels } from '@/features/models';
import { useModelModeDefault } from '@/features/model-mode-defaults';
import { ModelSelectOptions } from '@/widgets/model-select-options';
import { modeOptionsForLevel } from '@/widgets/org-default-model-card/lib/mode-options';
import type {
  Chatbot,
  BotSettings,
} from '@/pages/admin-settings/chatbots-settings/model/chatbots';
import { Button } from '@ayunis/ui/components/button';
import { BotField } from './BotField';

export function BotSettingsTab({
  chatbot,
  onInsights,
}: Readonly<{
  chatbot: Chatbot;
  onInsights: () => void;
}>) {
  const { t, i18n } = useTranslation('admin-settings-chatbots');
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>{t('general')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <BotField name="name" placeholder={t('placeholder')} />
          <BotField
            name="task"
            label={t('instructions')}
            placeholder={t('taskHint')}
          />
          <DefaultModel />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t('limits')}</CardTitle>
          <CardDescription>
            {chatbot.active
              ? t('usageHint', {
                  used: chatbot.used.toLocaleString(i18n.language),
                  limit: Number(chatbot.credits).toLocaleString(i18n.language),
                })
              : t('limitHint')}
          </CardDescription>
          <CardAction>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onInsights}
              data-testid="bot-to-insights"
            >
              {t('toInsights')}
              <ArrowRight />
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent className="grid gap-5">
          <BotField
            name="credits"
            label={t('creditLabel')}
            placeholder={t('limitPlaceholder')}
          />
          <div className="grid gap-5 @lg:grid-cols-2">
            <BotField name="monthlyMessages" placeholder={t('unlimited')} />
            <BotField name="visitMessages" placeholder={t('unlimited')} />
          </div>
          <BotField
            name="limitMessage"
            placeholder={t('defaultLimitMessage')}
          />
          <BotField
            name="visitLimitMessage"
            placeholder={t('defaultVisitLimitMessage')}
          />
        </CardContent>
      </Card>
    </>
  );
}

export function DefaultModel() {
  const { t: botText } = useTranslation('admin-settings-chatbots');
  const { t } = useTranslation('admin-settings-models');
  const { control } = useFormContext<BotSettings>();
  const { models, isLoading } = useLanguageModels();
  const defaults = useModelModeDefault({ level: 'org' });
  const options = models.flatMap((model) =>
    model.isPermitted && model.permittedModelId
      ? [{ ...model, id: model.permittedModelId }]
      : [],
  );
  const current = options.find(
    (model) => model.id === defaults.currentPermittedModelId,
  );
  const modes = modeOptionsForLevel(
    defaults.availableModes,
    defaults.mode,
    current,
  );
  return (
    <FormField
      control={control}
      name="model"
      render={({ field }) => (
        <FormItem>
          <FormLabel>{t('models.defaultModel.label')}</FormLabel>
          <Select
            value={field.value}
            disabled={isLoading || defaults.isLoading}
            onValueChange={(value) => {
              const mode = getModeFromValue(value);
              if (!mode || defaults.availableModes.includes(mode))
                field.onChange(value);
            }}
          >
            <FormControl>
              <SelectTrigger className="w-full min-w-0" data-testid="bot-model">
                <SelectValue
                  placeholder={t('models.defaultModel.placeholder')}
                />
              </SelectTrigger>
            </FormControl>
            <SelectContent position="popper" sideOffset={4}>
              <SelectItem value="org-default">
                {botText('organizationDefault')}
              </SelectItem>
              <SelectSeparator />
              <ModelSelectOptions
                models={options}
                modes={modes}
                showHeading={false}
              />
            </SelectContent>
          </Select>
        </FormItem>
      )}
    />
  );
}
