import { useRef, useState } from 'react';
import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Check, Pipette } from 'lucide-react';
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from '@ayunis/ui/components/form';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@ayunis/ui/components/input-group';
import type { BotSettings } from '@/pages/admin-settings/chatbots-settings/model/chatbots';
import {
  contrast,
  defaultColor,
} from '@/pages/admin-settings/chatbots-settings/model/appearance';

const presets = [
  defaultColor,
  '#0a4a7f',
  '#2e7d4f',
  '#b45309',
  '#c8102e',
  '#1f2937',
];

const hexPattern = /^#[0-9a-f]{6}$/i;

export function BrandColor() {
  const { t, i18n } = useTranslation('admin-settings-chatbots');
  const { control } = useFormContext<BotSettings>();
  const picker = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<string>();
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
              {presets.map((color) => (
                <Swatch
                  key={color}
                  color={color}
                  selected={field.value.toLowerCase() === color}
                  onSelect={() => field.onChange(color)}
                />
              ))}
            </div>
            <InputGroup className="w-36">
              <FormControl>
                <InputGroupInput
                  className="font-mono uppercase"
                  maxLength={7}
                  spellCheck={false}
                  value={draft ?? field.value}
                  onBlur={() => {
                    setDraft(undefined);
                    field.onBlur();
                  }}
                  onChange={(event) => {
                    const next = event.target.value.trim();
                    setDraft(next);
                    if (hexPattern.test(next))
                      field.onChange(next.toLowerCase());
                  }}
                  data-testid="bot-color-hex"
                />
              </FormControl>
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  size="icon-xs"
                  aria-label={t('design.customColor')}
                  title={t('design.customColor')}
                  onClick={() => picker.current?.click()}
                  data-testid="bot-color-custom"
                >
                  <Pipette />
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
            <input
              ref={picker}
              type="color"
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              value={field.value}
              onChange={(event) => field.onChange(event.target.value)}
            />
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

function Swatch({
  color,
  selected,
  onSelect,
}: Readonly<{ color: string; selected: boolean; onSelect: () => void }>) {
  return (
    <button
      type="button"
      className="flex size-7 items-center justify-center rounded-full"
      style={{ backgroundColor: color, color: contrast(color).text }}
      aria-label={color.toUpperCase()}
      aria-pressed={selected}
      onClick={onSelect}
    >
      {selected && <Check className="size-4" strokeWidth={3} />}
    </button>
  );
}
