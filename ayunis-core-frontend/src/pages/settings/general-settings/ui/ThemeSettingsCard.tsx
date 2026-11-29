import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@ayunis/ui/components/card';
import { Label } from '@ayunis/ui/components/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ayunis/ui/components/select';
import {
  THEME_PREFERENCES,
  isThemePreference,
  useTheme,
} from '@/features/theme';
import { useTranslation } from 'react-i18next';
import { SettingsFieldRow } from '@/pages/settings/settings-layout';

export function ThemeSettingsCard() {
  const { t } = useTranslation('settings');
  const { theme, setTheme } = useTheme();

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('general.appearance')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <SettingsFieldRow>
          <div className="min-w-0 space-y-0.5">
            <Label htmlFor="color-scheme">{t('general.colorScheme')}</Label>
            <div className="text-sm text-muted-foreground">
              {t('general.colorSchemeDescription')}
            </div>
          </div>
          <Select
            value={theme}
            onValueChange={(value) => {
              if (isThemePreference(value)) setTheme(value);
            }}
          >
            <SelectTrigger
              id="color-scheme"
              className="w-40 shrink-0"
              data-testid="settings-color-scheme-select"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {THEME_PREFERENCES.map((option) => (
                <SelectItem key={option} value={option}>
                  {t(`general.colorSchemes.${option}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </SettingsFieldRow>
      </CardContent>
    </Card>
  );
}
