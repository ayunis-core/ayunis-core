import type { ReactNode } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  Card,
  CardContent,
  CardHeader,
  CardDescription,
  CardTitle,
  CardImage,
} from '@ayunis/ui/components/card';
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from '@ayunis/ui/components/accordion';
import { cn } from '@ayunis/ui/lib/cn';
import type { BotSettings } from '@/pages/admin-settings/chatbots-settings/model/chatbots';
import town from './stadtansicht.avif';

export function CityPage({ children }: Readonly<{ children: ReactNode }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  const { control } = useFormContext<BotSettings>();
  const [website, placement, side] = useWatch({
    control,
    name: ['website', 'placement', 'design.side'],
  });
  const inline = placement === 'inline';
  return (
    <div className="relative @container min-h-0 flex-1">
      <Card
        className="absolute inset-0 @container gap-5 overflow-y-auto"
        data-testid="citizen-page"
      >
        <CardHeader>
          <CardTitle>{t('city.name')}</CardTitle>
          <CardDescription className="truncate">
            {website.trim() || 'www.musterstadt.de'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center justify-between gap-5">
            <div className="space-y-2">
              <h2 className="text-xl font-semibold @lg:text-2xl">
                {t('siteTitle')}
              </h2>
              <CardDescription>{t('city.intro')}</CardDescription>
            </div>
            <CardImage
              src={town}
              alt=""
              className="hidden aspect-video w-1/3 shrink-0 rounded-lg @sm:block"
            />
          </div>
          {inline && children}
          <Services />
        </CardContent>
      </Card>
      {!inline && (
        <div
          className={cn(
            'absolute inset-x-2 bottom-2 mx-auto max-h-[calc(100%-1rem)] max-w-sm overflow-y-auto p-1 @lg:inset-x-5 @lg:bottom-5 @lg:max-h-[calc(100%-2.5rem)]',
            placement === 'bubble' && (side === 'right' ? 'mr-0' : 'ml-0'),
          )}
        >
          {children}
        </div>
      )}
    </div>
  );
}

function Services() {
  const { t } = useTranslation('admin-settings-chatbots');
  return (
    <Accordion type="single" collapsible>
      {(['office', 'rules', 'events'] as const).map((key) => (
        <AccordionItem key={key} value={key}>
          <AccordionTrigger>{t(`city.${key}`)}</AccordionTrigger>
          <AccordionContent>{t(`city.${key}Info`)}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
