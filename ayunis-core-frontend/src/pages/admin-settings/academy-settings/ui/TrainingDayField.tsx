import { useState } from 'react';
import { Controller } from 'react-hook-form';
import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { CalendarIcon } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import { Calendar } from '@ayunis/ui/components/calendar';
import { Label } from '@ayunis/ui/components/label';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@ayunis/ui/components/popover';
import { cn } from '@ayunis/ui/lib/cn';
import { calendarDateOfDay } from '@/shared/lib/calendar-day';
import {
  dayOfCalendarDate,
  selectableTrainingDays,
} from '@/pages/admin-settings/academy-settings/model/external-training';
import type { ExternalTrainingFormFields } from '@/pages/admin-settings/academy-settings/model/external-training';

const DATE_FIELD_ID = 'academy-external-training-date';

interface TrainingDayFieldProps {
  form: UseFormReturn<ExternalTrainingFormFields>;
}

export function TrainingDayField({ form }: Readonly<TrainingDayFieldProps>) {
  const { t, i18n } = useTranslation('admin-settings-academy');
  const [open, setOpen] = useState(false);
  const { earliest, latest } = selectableTrainingDays();

  return (
    <Controller
      control={form.control}
      name="completedOn"
      rules={{ required: t('externalTraining.validation.required') }}
      render={({ field, fieldState: { error } }) => {
        const selected = field.value
          ? calendarDateOfDay(field.value)
          : undefined;
        return (
          <div className="grid gap-2">
            <Label htmlFor={DATE_FIELD_ID}>
              {t('externalTraining.completedOn')}
            </Label>
            <Popover open={open} onOpenChange={setOpen}>
              <PopoverTrigger asChild>
                <Button
                  id={DATE_FIELD_ID}
                  ref={field.ref}
                  type="button"
                  variant="outline"
                  aria-invalid={error !== undefined}
                  aria-describedby={`${DATE_FIELD_ID}-${error ? 'error' : 'hint'}`}
                  data-testid={DATE_FIELD_ID}
                  data-day={field.value}
                  className={cn(
                    'w-full justify-start font-normal',
                    !selected && 'text-muted-foreground',
                  )}
                >
                  <CalendarIcon />
                  {selected
                    ? selected.toLocaleDateString(i18n.language, {
                        dateStyle: 'long',
                      })
                    : t('externalTraining.pickDate')}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={selected}
                  defaultMonth={selected ?? latest}
                  startMonth={earliest}
                  endMonth={latest}
                  disabled={{ before: earliest, after: latest }}
                  onSelect={(date) => {
                    if (!date) return;
                    field.onChange(dayOfCalendarDate(date));
                    setOpen(false);
                  }}
                />
              </PopoverContent>
            </Popover>
            {error ? (
              <p
                id={`${DATE_FIELD_ID}-error`}
                role="alert"
                className="text-sm text-destructive"
                data-testid="academy-external-training-error"
              >
                {error.message}
              </p>
            ) : (
              <p
                id={`${DATE_FIELD_ID}-hint`}
                className="text-sm text-muted-foreground"
              >
                {t('externalTraining.hint')}
              </p>
            )}
          </div>
        );
      }}
    />
  );
}
