import { useRef, useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FeedbackArea } from '@ayunis/api-client/schemas';
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxItem,
  ComboboxList,
  ComboboxValue,
  useComboboxAnchor,
} from '@ayunis/ui/components/combobox';
import {
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@ayunis/ui/components/form';
import type { FeedbackFormFields } from '@/widgets/app-sidebar/model/feedback-form-fields';

const AREAS = [
  FeedbackArea.general,
  FeedbackArea.chat,
  FeedbackArea.workspaces,
  FeedbackArea.skills,
  FeedbackArea.knowledge,
  FeedbackArea.meetings,
  FeedbackArea.marketplace,
  FeedbackArea.settings,
] as const;

interface FeedbackAreaOption {
  value: FeedbackArea;
  label: string;
}

interface FeedbackAreasFieldProps {
  form: UseFormReturn<FeedbackFormFields>;
  disabled: boolean;
}

export function FeedbackAreasField({
  form,
  disabled,
}: Readonly<FeedbackAreasFieldProps>) {
  const { t } = useTranslation('common');
  const containerRef = useRef<HTMLDivElement>(null);
  const anchorRef = useComboboxAnchor();
  const [open, setOpen] = useState(false);
  const options: FeedbackAreaOption[] = AREAS.map((value) => ({
    value,
    label: t(`feedback.area.${value}`),
  }));

  return (
    <FormField
      control={form.control}
      name="areas"
      render={({ field }) => (
        <FormItem>
          <FormLabel htmlFor="feedback-areas-input">
            {t('feedback.areas')}
          </FormLabel>
          <div ref={containerRef}>
            <Combobox
              items={options}
              multiple
              value={options.filter((option) =>
                field.value.includes(option.value),
              )}
              onValueChange={(selected) => {
                field.onChange(selected.map((option) => option.value));
                setOpen(false);
              }}
              open={open}
              onOpenChange={setOpen}
              isItemEqualToValue={(a, b) => a.value === b.value}
              disabled={disabled}
            >
              <ComboboxChips
                ref={anchorRef}
                data-testid="feedback-areas-selector"
              >
                <ComboboxValue>
                  {(selected: FeedbackAreaOption[]) => (
                    <>
                      {selected.map((option) => (
                        <ComboboxChip
                          key={option.value}
                          aria-label={option.label}
                        >
                          {option.label}
                        </ComboboxChip>
                      ))}
                      <ComboboxChipsInput
                        id="feedback-areas-input"
                        data-testid="feedback-areas-input"
                        placeholder={
                          selected.length ? '' : t('feedback.area.general')
                        }
                        aria-invalid={!!form.formState.errors.areas}
                      />
                    </>
                  )}
                </ComboboxValue>
              </ComboboxChips>
              <ComboboxContent anchor={anchorRef} container={containerRef}>
                <ComboboxEmpty>{t('feedback.noAreaFound')}</ComboboxEmpty>
                <ComboboxList>
                  {(option: FeedbackAreaOption) => (
                    <ComboboxItem
                      key={option.value}
                      value={option}
                      data-testid={`feedback-area-${option.value}`}
                    >
                      {option.label}
                    </ComboboxItem>
                  )}
                </ComboboxList>
              </ComboboxContent>
            </Combobox>
          </div>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
