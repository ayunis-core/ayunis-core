import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@ayunis/ui/components/form';
import { Input } from '@ayunis/ui/components/input';
import { Textarea } from '@ayunis/ui/components/textarea';
import { SkillImproveButton } from '@/widgets/skill-improve-button';
import type { BotSettings } from '@/pages/admin-settings/chatbots-settings/model/chatbots';

type TextField =
  'name' | 'task' | 'website' | 'credits' | 'monthlyMessages' | 'visitMessages';

export function BotField({
  name,
  label,
  placeholder,
}: Readonly<{ name: TextField; label?: string; placeholder?: string }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  const { control, getValues } = useFormContext<BotSettings>();
  return (
    <FormField
      name={name}
      control={control}
      render={({ field }) => (
        <FormItem>
          <div className="flex min-h-6 items-center justify-between gap-2">
            <FormLabel>{label ?? t(name)}</FormLabel>
            {name === 'task' && (
              <SkillImproveButton
                field="instructions"
                name={getValues('name')}
                trigger=""
                instructions={field.value}
                onImproved={field.onChange}
              />
            )}
          </div>
          <FormControl>
            {name === 'task' ? (
              <Textarea {...field} placeholder={placeholder} />
            ) : (
              <Input
                {...field}
                placeholder={placeholder}
                inputMode={inputMode(name)}
              />
            )}
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

function inputMode(name: TextField) {
  if (name === 'website') return 'url';
  if (name === 'name' || name === 'task') return 'text';
  return 'numeric';
}
