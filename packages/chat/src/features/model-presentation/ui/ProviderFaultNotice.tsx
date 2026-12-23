import { TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Alert, AlertDescription } from '@ayunis/ui/components/alert';
import { cn } from '@ayunis/ui/lib/cn';

interface ProviderFaultNoticeProps {
  modelName: string;
  className?: string;
}

export function ProviderFaultNotice({
  modelName,
  className,
}: Readonly<ProviderFaultNoticeProps>) {
  const { t } = useTranslation('chat');

  return (
    <Alert
      variant="warning"
      className={cn('mb-2', className)}
      data-testid="chat-model-provider-fault-alert"
    >
      <TriangleAlert />
      <AlertDescription>
        {t('chat.modelProviderFaultWarning', { modelName })}
      </AlertDescription>
    </Alert>
  );
}
