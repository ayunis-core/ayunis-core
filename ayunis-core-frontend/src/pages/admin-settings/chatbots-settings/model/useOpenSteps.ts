import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { BotSettings } from './chatbots';
import { defaultDesign, openSetupSteps } from './settings';
import { useSetupProgress } from './setup-progress';

export function useOpenSteps() {
  const { t } = useTranslation('admin-settings-chatbots');
  const { control } = useFormContext<BotSettings>();
  const [collections, credits, website, design] = useWatch({
    control,
    name: ['collections', 'credits', 'website', 'design'],
  });
  const { tested, embedded } = useSetupProgress();
  return openSetupSteps({
    fields: { collections, credits, website, design },
    standardDesign: defaultDesign(t),
    tested,
    embedded,
  });
}
