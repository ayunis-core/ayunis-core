import { useTranslation } from 'react-i18next';
import { useFormContext, useWatch } from 'react-hook-form';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@ayunis/ui/components/card';
import {
  FormField,
  FormItem,
  FormLabel,
  FormControl,
} from '@ayunis/ui/components/form';
import { Input } from '@ayunis/ui/components/input';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@ayunis/ui/components/select';
import { Textarea } from '@ayunis/ui/components/textarea';
import type { BotSettings } from '@/pages/admin-settings/chatbots-settings/model/chatbots';
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from '@ayunis/ui/components/accordion';
import { BotLogoField } from './BotAppearance';
import { BrandColor } from './BrandColor';
import { PlacementOptions } from './PlacementOptions';

export function BotDesignTab({
  onPlacement,
}: Readonly<{ onPlacement: () => void }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  const { control } = useFormContext<BotSettings>();
  const placement = useWatch({ control, name: 'placement' });
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>{t('placement')}</CardTitle>
          <CardDescription>{t('integrationHint')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <PlacementOptions onChange={onPlacement} />
          {placement === 'bubble' && (
            <div className="grid gap-5 @lg:grid-cols-2">
              <DesignText name="label" />
              <BubbleSide />
            </div>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t('design.appearance')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <BrandColor />
          <BotLogoField />
          <Accordion type="single" collapsible>
            <AccordionItem value="advanced">
              <AccordionTrigger>{t('design.advanced')}</AccordionTrigger>
              <AccordionContent className="grid gap-5 pb-0">
                <AppearanceOption
                  name="font"
                  options={['default', 'website', 'arial', 'georgia']}
                />
                <AppearanceOption
                  name="corners"
                  options={['default', 'square', 'round']}
                />
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t('design.chat')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <DesignText name="title" />
          <DesignText name="welcome" />
          <DesignText name="placeholder" />
        </CardContent>
      </Card>
    </>
  );
}

function DesignText({
  name,
}: Readonly<{
  name: 'title' | 'welcome' | 'placeholder' | 'label';
}>) {
  const { t } = useTranslation('admin-settings-chatbots');
  const { control } = useFormContext<BotSettings>();
  return (
    <FormField
      name={`design.${name}`}
      control={control}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{t(`design.${name}`)}</FormLabel>
          <FormControl>
            {name === 'welcome' ? (
              <Textarea {...field} />
            ) : (
              <Input
                {...field}
                placeholder={name === 'title' ? 'Ayunis Core' : undefined}
              />
            )}
          </FormControl>
        </FormItem>
      )}
    />
  );
}

function BubbleSide() {
  const { t } = useTranslation('admin-settings-chatbots');
  const { control } = useFormContext<BotSettings>();
  return (
    <FormField
      control={control}
      name="design.side"
      render={({ field }) => (
        <FormItem>
          <FormLabel>{t('design.position')}</FormLabel>
          <Select value={field.value} onValueChange={field.onChange}>
            <FormControl>
              <SelectTrigger className="w-full" data-testid="bot-side">
                <SelectValue />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              <SelectItem value="right">{t('design.right')}</SelectItem>
              <SelectItem value="left">{t('design.left')}</SelectItem>
            </SelectContent>
          </Select>
        </FormItem>
      )}
    />
  );
}

function AppearanceOption({
  name,
  options,
}: Readonly<{
  name: 'font' | 'corners';
  options: ('default' | 'website' | 'arial' | 'georgia' | 'round' | 'square')[];
}>) {
  const { t } = useTranslation('admin-settings-chatbots');
  const { control } = useFormContext<BotSettings>();
  return (
    <FormField
      name={`design.${name}`}
      control={control}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{t(`design.${name}`)}</FormLabel>
          <Select value={field.value} onValueChange={field.onChange}>
            <FormControl>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {options.map((key) => (
                <SelectItem key={key} value={key}>
                  {t(`design.${key}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormItem>
      )}
    />
  );
}
