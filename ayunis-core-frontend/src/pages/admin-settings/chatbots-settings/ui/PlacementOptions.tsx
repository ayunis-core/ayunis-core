import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
} from '@ayunis/ui/components/form';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ayunis/ui/components/select';
import {
  placements,
  type BotSettings,
} from '@/pages/admin-settings/chatbots-settings/model/chatbots';

export function PlacementOptions({
  onChange,
}: Readonly<{ onChange?: () => void }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  const { control } = useFormContext<BotSettings>();
  return (
    <FormField
      name="placement"
      control={control}
      render={({ field }) => (
        <FormItem>
          <Select
            value={field.value}
            onValueChange={(value) => {
              field.onChange(value);
              onChange?.();
            }}
          >
            <FormControl>
              <SelectTrigger
                className="w-full"
                aria-label={t('placement')}
                data-testid="bot-placement"
              >
                <SelectValue />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {placements.map((placement) => (
                <SelectItem
                  key={placement}
                  value={placement}
                  data-testid={`placement-${placement}`}
                >
                  {t(placement)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FormDescription>{t(`placementHint.${field.value}`)}</FormDescription>
        </FormItem>
      )}
    />
  );
}
