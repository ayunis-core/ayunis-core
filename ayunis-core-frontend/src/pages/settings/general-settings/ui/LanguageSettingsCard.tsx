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
import { useLanguage, type Language } from '@/features/language';
import { useTranslation } from 'react-i18next';
import { SettingsFieldRow } from '@/pages/settings/settings-layout';

export function LanguageSettingsCard() {
  const { t } = useTranslation('settings');
  const { language, setLanguage, availableLanguages } = useLanguage();

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('general.languageRegion')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <SettingsFieldRow>
          <div className="min-w-0 space-y-0.5">
            <Label htmlFor="language-select">
              {t('general.displayLanguage')}
            </Label>
            <div className="text-sm text-muted-foreground">
              {t('general.displayLanguageDescription')}
            </div>
          </div>
          <Select
            value={language}
            onValueChange={(value: Language) => {
              void setLanguage(value);
            }}
          >
            <SelectTrigger
              id="language-select"
              className="w-full min-w-0 sm:w-[180px]"
              data-testid="settings-language-select"
            >
              <SelectValue placeholder={t('general.selectLanguage')} />
            </SelectTrigger>
            <SelectContent>
              {availableLanguages.map((lang) => (
                <SelectItem key={lang.code} value={lang.code}>
                  {lang.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </SettingsFieldRow>
      </CardContent>
    </Card>
  );
}
