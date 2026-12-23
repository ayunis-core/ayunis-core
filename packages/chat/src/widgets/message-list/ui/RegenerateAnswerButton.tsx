import { RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import { cn } from '@ayunis/ui/lib/cn';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@ayunis/ui/components/tooltip';

interface RegenerateAnswerButtonProps {
  readonly disabled: boolean;
  readonly onRegenerate: () => void;
  readonly className?: string;
}

export default function RegenerateAnswerButton({
  disabled,
  onRegenerate,
  className,
}: RegenerateAnswerButtonProps) {
  const { t } = useTranslation('chat');
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn('h-7 w-7 mt-1', className)}
          disabled={disabled}
          onClick={onRegenerate}
          aria-label={t('chat.regenerateAnswer')}
          data-testid="message-regenerate"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{t('chat.regenerateAnswer')}</TooltipContent>
    </Tooltip>
  );
}
