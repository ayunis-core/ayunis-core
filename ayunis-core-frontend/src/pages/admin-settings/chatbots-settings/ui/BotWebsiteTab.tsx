import { useState } from 'react';
import { X } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogClose,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from '@ayunis/ui/components/dialog';
import { Tabs, TabsList, TabsTrigger } from '@ayunis/ui/components/tabs';
import { cn } from '@ayunis/ui/lib/cn';
import { InlinePreview } from './ChatPreview';
import { useTranslation } from 'react-i18next';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@ayunis/ui/components/card';
import { useWatch, useFormContext } from 'react-hook-form';
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from '@ayunis/ui/components/accordion';
import { CopyButton } from '@/shared/ui/copy-button';
import type { BotSettings } from '@/pages/admin-settings/chatbots-settings/model/chatbots';
import { BotField } from './BotField';
import { PlacementOptions } from './PlacementOptions';

export function BotWebsiteTab({ botId }: Readonly<{ botId: string }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <CardTitle>{t('integration')}</CardTitle>
          <CardDescription>{t('integrationHint')}</CardDescription>
        </div>
        <CitizenPreview />
      </CardHeader>
      <CardContent className="space-y-5">
        <BotField name="website" placeholder={t('sourceHint')} />
        <PlacementOptions />
        <Installation botId={botId} />
      </CardContent>
    </Card>
  );
}

function Installation({ botId }: Readonly<{ botId: string }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  const { control } = useFormContext<BotSettings>();
  const placement = useWatch({ control, name: 'placement' });
  return (
    <Accordion type="single" collapsible>
      <AccordionItem value="code">
        <AccordionTrigger data-testid="bot-install">
          {t('install.title')}
        </AccordionTrigger>
        <AccordionContent className="space-y-3">
          <p className="text-muted-foreground">{t('install.hint')}</p>
          <Snippet
            label={t('install.script')}
            testId="copy-embed"
            code='<script defer src="https://ayunis.example/chat.js" data-org="musterstadt"></script>'
          />
          {placement === 'inline' && (
            <Snippet
              label={t('install.placeholder')}
              testId="copy-placeholder"
              code={`<div data-ayunisbot="${botId}"></div>`}
            />
          )}
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

function Snippet({
  label,
  code,
  testId,
}: Readonly<{ label: string; code: string; testId: string }>) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">{label}</span>
        <CopyButton label={label} value={code} testId={testId} />
      </div>
      <code className="block text-xs wrap-anywhere select-all">{code}</code>
    </div>
  );
}

function CitizenPreview() {
  const { t } = useTranslation('admin-settings-chatbots');
  const [width, setWidth] = useState('desktop');
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          size="sm"
          type="button"
          variant="outline"
          data-testid="citizen-open"
        >
          {t('city.preview')}
        </Button>
      </DialogTrigger>
      <DialogContent
        size="wide"
        showCloseButton={false}
        className="flex h-[90dvh] flex-col max-sm:p-3 sm:w-[calc(100%-2rem)] sm:max-w-5xl"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex-1 space-y-1">
            <DialogTitle>{t('city.preview')}</DialogTitle>
            <DialogDescription>{t('city.demo')}</DialogDescription>
          </div>
          <Tabs
            value={width}
            onValueChange={setWidth}
            className="hidden sm:flex"
          >
            <TabsList aria-label={t('city.width')}>
              {(['desktop', 'mobile'] as const).map((mode) => (
                <TabsTrigger
                  key={mode}
                  value={mode}
                  data-testid={`city-${mode}`}
                >
                  {t(`city.${mode}`)}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <DialogClose asChild>
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              aria-label={t('close')}
            >
              <X />
            </Button>
          </DialogClose>
        </div>
        <div
          className={cn(
            'mx-auto flex min-h-0 w-full flex-1 flex-col',
            width === 'mobile' && 'max-w-sm',
          )}
        >
          <InlinePreview surface="citizen" />
        </div>
      </DialogContent>
    </Dialog>
  );
}
