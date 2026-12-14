import { useTranslation } from 'react-i18next';

export function InputDisclaimer() {
  const { t } = useTranslation('chat');
  return (
    <p className="@container mt-2 text-center text-balance text-xs text-muted-foreground">
      <span className="@xl:hidden">{t('chat.inputDisclaimerCompact')}</span>
      <span className="hidden @xl:inline">{t('chat.inputDisclaimer')}</span>
    </p>
  );
}
