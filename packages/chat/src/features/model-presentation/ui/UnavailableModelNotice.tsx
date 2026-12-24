import { AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import { cn } from '@ayunis/ui/lib/cn';
import {
  Alert,
  AlertTitle,
  AlertDescription,
} from '@ayunis/ui/components/alert';

export function UnavailableModelNotice({
  onNewChat,
  className,
}: Readonly<{ onNewChat: () => void; className?: string }>) {
  const { t } = useTranslation('chat');

  return (
    <Alert variant="warning" className={cn('mb-2', className)}>
      <AlertTriangle />
      <AlertTitle>{t('chat.modelUnavailableTitle')}</AlertTitle>
      <AlertDescription>
        {t('chat.modelUnavailableDescription')}
        <Button
          variant="outline"
          size="sm"
          onClick={onNewChat}
          className="mt-2"
        >
          {t('newChat.newChat')}
        </Button>
      </AlertDescription>
    </Alert>
  );
}
