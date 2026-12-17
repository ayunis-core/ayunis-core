import { useTranslation } from 'react-i18next';
import { StartComposer } from '@ayunis/chat/composer';

export function VisitorComposer({
  placeholder,
  busy = false,
  onAsk,
}: Readonly<{
  placeholder: string;
  busy?: boolean;
  onAsk: (question: string) => void;
}>) {
  const { t } = useTranslation('admin-settings-chatbots');
  return (
    <StartComposer
      config={{ layout: 'narrow' }}
      modelPicker={false}
      voiceInput={false}
      anonymousHints={{
        enabled: t('test.anonymousOn'),
        disabled: t('test.anonymousOff'),
      }}
      autoFocus={false}
      placeholder={placeholder}
      busy={busy}
      onStart={({ text }, accepted) => {
        if (!text.trim()) return;
        onAsk(text.trim());
        accepted();
      }}
      onStop={() => undefined}
    />
  );
}
