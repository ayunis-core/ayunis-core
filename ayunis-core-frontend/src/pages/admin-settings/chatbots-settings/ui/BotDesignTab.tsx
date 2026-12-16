import { useTranslation } from 'react-i18next';
import { useFormContext, useWatch } from 'react-hook-form';
import { X } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from '@ayunis/ui/components/card';
import {
  FormField,
  FormItem,
  FormLabel,
  FormControl,
} from '@ayunis/ui/components/form';
import { Input } from '@ayunis/ui/components/input';
import { Label } from '@ayunis/ui/components/label';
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
import {
  contrast,
  defaultColor,
} from '@/pages/admin-settings/chatbots-settings/model/appearance';
import { BotLogoField } from './BotAppearance';

export function BotDesignTab() {
  const { t } = useTranslation('admin-settings-chatbots');
  const { control } = useFormContext<BotSettings>();
  const placement = useWatch({ control, name: 'placement' });
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>{t('design.appearance')}</CardTitle>
        </CardHeader>
        <CardContent>
          <BrandColor />
          <BotLogoField />
          <Accordion type="single" collapsible>
            <AccordionItem value="advanced">
              <AccordionTrigger>{t('design.advanced')}</AccordionTrigger>
              <AccordionContent className="grid gap-3">
                <AppearanceOption
                  name="font"
                  options={['default', 'arial', 'georgia']}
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
          <DesignText name="subtitle" />
          <DesignText name="welcome" />
          <Suggestions />
        </CardContent>
      </Card>
      {placement === 'bubble' && <BubbleSettings />}
      <Card>
        <CardHeader>
          <CardTitle>{t('design.hints')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <DesignText name="notice" />
        </CardContent>
      </Card>
    </>
  );
}

function DesignText({
  name,
}: Readonly<{ name: 'title' | 'subtitle' | 'welcome' | 'label' | 'notice' }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  const { control } = useFormContext<BotSettings>();
  const botName = useWatch({ control, name: 'name' });
  return (
    <FormField
      name={`design.${name}`}
      control={control}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{t(`design.${name}`)}</FormLabel>
          <FormControl>
            {name === 'welcome' || name === 'notice' ? (
              <Textarea {...field} />
            ) : (
              <Input
                {...field}
                placeholder={name === 'title' ? botName : undefined}
              />
            )}
          </FormControl>
        </FormItem>
      )}
    />
  );
}

function Suggestions() {
  const { t } = useTranslation('admin-settings-chatbots');
  const { control } = useFormContext<BotSettings>();
  return (
    <FormField
      control={control}
      name="design.suggestions"
      render={({ field }) => (
        <div className="space-y-2">
          <Label>{t('design.suggestions')}</Label>
          {field.value.map((value, index) => {
            const label = t('design.question', { count: index + 1 });
            return (
              <div key={label} className="flex items-center gap-1">
                <Input
                  aria-label={label}
                  value={value}
                  onChange={(event) =>
                    field.onChange(
                      field.value.map((q, i) =>
                        i === index ? event.target.value : q,
                      ),
                    )
                  }
                />
                <Button
                  size="icon-sm"
                  type="button"
                  variant="ghost"
                  aria-label={t('design.remove', { count: index + 1 })}
                  onClick={() =>
                    field.onChange(field.value.filter((_, i) => i !== index))
                  }
                >
                  <X />
                </Button>
              </div>
            );
          })}
          {field.value.length < 4 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => field.onChange([...field.value, ''])}
              data-testid="bot-add-suggestion"
            >
              {t('design.add')}
            </Button>
          )}
        </div>
      )}
    />
  );
}

function BubbleSettings() {
  const { t } = useTranslation('admin-settings-chatbots');
  const { control } = useFormContext<BotSettings>();
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('design.bubble')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <DesignText name="label" />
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
      </CardContent>
    </Card>
  );
}

function BrandColor() {
  const { t, i18n } = useTranslation('admin-settings-chatbots');
  const { control } = useFormContext<BotSettings>();
  return (
    <FormField
      name="design.color"
      control={control}
      render={({ field }) => {
        const { text, ratio } = contrast(field.value);
        return (
          <FormItem>
            <FormLabel>{t('design.color')}</FormLabel>
            <div className="flex flex-wrap items-center gap-2">
              <FormControl>
                <Input type="color" className="w-16" {...field} />
              </FormControl>
              <span className="text-sm">{field.value.toUpperCase()}</span>
              {field.value !== defaultColor && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => field.onChange(defaultColor)}
                >
                  {t('design.resetColor')}
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground" aria-live="polite">
              {t('design.contrast', {
                ratio: ratio.toLocaleString(i18n.language, {
                  maximumFractionDigits: 1,
                }),
                color: t(text === '#ffffff' ? 'design.white' : 'design.black'),
              })}
            </p>
          </FormItem>
        );
      }}
    />
  );
}

function AppearanceOption({
  name,
  options,
}: Readonly<{
  name: 'font' | 'corners';
  options: ('default' | 'arial' | 'georgia' | 'round' | 'square')[];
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
