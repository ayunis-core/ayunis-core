import { RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@ayunis/ui/components/tooltip';

interface RegenerateAnswerButtonProps {
  readonly disabled: boolean;
  readonly onRegenerate: () => void;
}

export default function RegenerateAnswerButton({
  disabled,
  onRegenerate,
}: RegenerateAnswerButtonProps) {
  const { t } = useTranslation('chat');
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 mt-1"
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
