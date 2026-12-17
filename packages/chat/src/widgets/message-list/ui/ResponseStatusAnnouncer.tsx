import { useState } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * Tells screen reader users when an answer starts and when it is finished.
 * It stays mounted so the live region exists before its text changes, and it
 * never repeats the streamed text itself.
 */
export function ResponseStatusAnnouncer({
  isResponding,
}: Readonly<{ isResponding: boolean }>) {
  const { t } = useTranslation('chat');
  const [wasResponding, setWasResponding] = useState(isResponding);
  const [announcement, setAnnouncement] = useState('');

  if (wasResponding !== isResponding) {
    setWasResponding(isResponding);
    setAnnouncement(
      isResponding ? t('chat.responseStarted') : t('chat.responseFinished'),
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="sr-only"
      data-testid="chat-response-status"
    >
      {announcement}
    </div>
  );
}
