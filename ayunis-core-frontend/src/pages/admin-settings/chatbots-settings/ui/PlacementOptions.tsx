import { useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { ArrowUp, MessageCircle } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import { Card } from '@ayunis/ui/components/card';
import { FormField, FormItem, FormLabel } from '@ayunis/ui/components/form';
import { Separator } from '@ayunis/ui/components/separator';
import { Skeleton } from '@ayunis/ui/components/skeleton';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@ayunis/ui/components/tabs';
import { cn } from '@ayunis/ui/lib/cn';
import {
  placements,
  type BotSettings,
  type Placement,
} from '@/pages/admin-settings/chatbots-settings/model/chatbots';
import { InlinePreview } from './ChatPreview';

export function PlacementOptions() {
  const { t } = useTranslation('admin-settings-chatbots');
  const { control } = useFormContext<BotSettings>();
  const [sketch, setSketch] = useState(false);
  return (
    <FormField
      name="placement"
      control={control}
      render={({ field }) => (
        <FormItem>
          <div className="flex items-center justify-between gap-2">
            <FormLabel>{t('placement')}</FormLabel>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              data-testid="toggle-sketch"
              onClick={() => setSketch(!sketch)}
            >
              {t(sketch ? 'showSite' : 'showSketch')}
            </Button>
          </div>
          <Tabs value={field.value} onValueChange={field.onChange}>
            <TabsList
              aria-label={t('placement')}
              data-testid="bot-placement"
              className={
                sketch ? 'grid w-full grid-cols-1 @lg:grid-cols-3' : 'flex-wrap'
              }
            >
              {placements.map((placement) => (
                <TabsTrigger
                  key={placement}
                  value={placement}
                  className={
                    sketch
                      ? 'min-w-0 justify-start gap-3 p-3 @lg:flex-col'
                      : 'h-auto grow'
                  }
                  data-testid={`placement-${placement}`}
                >
                  {sketch && <PageIllustration placement={placement} />}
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
          {!sketch && <InlinePreview key={field.value} surface="site" />}
        </FormItem>
      )}
    />
  );
}

function PageIllustration({ placement }: Readonly<{ placement: Placement }>) {
  const { control } = useFormContext<BotSettings>();
  const side = useWatch({ control, name: 'design.side' });
  return (
    <Card
      as="span"
      aria-hidden="true"
      className="relative w-28 shrink-0 gap-2 p-2 @lg:w-full @lg:gap-3 @lg:p-3"
    >
      <span className="flex items-center justify-between">
        <Skeleton className="h-2 w-1/4 animate-none" />
        <Skeleton className="h-1 w-1/3 animate-none" />
      </span>
      <Separator />
      <Skeleton className="h-2 w-3/5 animate-none" />
      {placement === 'inline' ? (
        <Button asChild size="xs">
          <span className="w-full">
            <MessageCircle />
          </span>
        </Button>
      ) : (
        <span className="grid h-6 grid-cols-2 gap-2">
          <Skeleton className="animate-none" />
          <Skeleton className="animate-none" />
        </span>
      )}
      <Skeleton className="h-1 w-4/5 animate-none" />
      {placement === 'bubble' && (
        <Button asChild size="icon-xs">
          <span
            className={cn(
              'absolute bottom-2',
              side === 'right' ? 'right-2' : 'left-2',
            )}
          >
            <MessageCircle />
          </span>
        </Button>
      )}
      {placement === 'island' && (
        <Button asChild size="xs">
          <span className="absolute inset-x-1/6 bottom-2 justify-end">
            <ArrowUp />
          </span>
        </Button>
      )}
    </Card>
  );
}
