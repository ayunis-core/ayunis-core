import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FormField, FormItem } from '@ayunis/ui/components/form';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@ayunis/ui/components/tabs';
import {
  placements,
  type BotSettings,
} from '@/pages/admin-settings/chatbots-settings/model/chatbots';
import { InlinePreview } from './ChatPreview';

export function PlacementOptions() {
  const { t } = useTranslation('admin-settings-chatbots');
  const { control } = useFormContext<BotSettings>();
  return (
    <FormField
      name="placement"
      control={control}
      render={({ field }) => (
        <FormItem className="gap-4">
          <Tabs value={field.value} onValueChange={field.onChange}>
            <TabsList
              aria-label={t('placement')}
              data-testid="bot-placement"
              className="w-full flex-wrap"
            >
              {placements.map((placement) => (
                <TabsTrigger
                  key={placement}
                  value={placement}
                  className="h-auto grow"
                  data-testid={`placement-${placement}`}
                >
                  <span className="whitespace-normal">{t(placement)}</span>
                </TabsTrigger>
              ))}
            </TabsList>
            {placements.map((placement) => (
              <TabsContent
                key={placement}
                value={placement}
                className="text-sm text-muted-foreground"
              >
                {t(`placementHint.${placement}`)}
              </TabsContent>
            ))}
          </Tabs>
          <InlinePreview key={field.value} surface="site" />
        </FormItem>
      )}
    />
  );
}
