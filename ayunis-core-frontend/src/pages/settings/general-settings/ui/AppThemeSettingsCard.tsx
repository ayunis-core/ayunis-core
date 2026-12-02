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
  findThemePack,
  themePacks,
  type ThemePackLocale,
} from '@ayunis/ui/themes';
import { isAppTheme, useAppTheme } from '@/features/theme';
import { useTranslation } from 'react-i18next';
import { SettingsFieldRow } from '@/pages/settings/settings-layout';

export function AppThemeSettingsCard() {
  const { t, i18n } = useTranslation('settings');
  const { appTheme, setAppTheme } = useAppTheme();
  const locale: ThemePackLocale = i18n.language.startsWith('en') ? 'en' : 'de';
  const selectedPack = findThemePack(appTheme);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('general.themes.title')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <SettingsFieldRow>
          <div className="min-w-0 space-y-0.5">
            <Label htmlFor="app-theme-select">
              {t('general.themes.label')}
            </Label>
            <div className="text-sm text-muted-foreground">
              {selectedPack
                ? selectedPack.description[locale]
                : t('general.themes.description')}
              {selectedPack && !selectedPack.supportsDarkMode
                ? ` ${t('general.themes.ignoresDarkMode')}`
                : ''}
            </div>
          </div>
          <Select
            value={appTheme}
            onValueChange={(value) => {
              if (isAppTheme(value)) setAppTheme(value);
            }}
          >
            <SelectTrigger
              id="app-theme-select"
              className="w-48 shrink-0"
              data-testid="settings-app-theme-select"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="core">
                {t('general.themes.options.core')}
              </SelectItem>
              {themePacks.map((pack) => (
                <SelectItem key={pack.id} value={pack.id}>
                  {pack.name[locale]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </SettingsFieldRow>
      </CardContent>
    </Card>
  );
}
