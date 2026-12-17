import { useTranslation } from 'react-i18next';
import { CircleHelp } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@ayunis/ui/components/tooltip';
import { getHelpCenterUrl } from '@/shared/lib/help-center';

interface HelpLinkProps {
  readonly path: string;
  /** Use "icon" for card-level links (icon-only with tooltip) */
  readonly variant?: 'default' | 'icon';
  /** Override the default "Help" label (used for both text and tooltip) */
  readonly label?: string;
}

export function HelpLink({
  path,
  variant = 'default',
  label: labelOverride,
}: HelpLinkProps) {
  const { t } = useTranslation('common');
  const url = getHelpCenterUrl(path);
  const label = labelOverride ?? t('common.helpLink');

  if (variant === 'icon') {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon" asChild>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={label}
            >
              <CircleHelp className="h-4 w-4" />
            </a>
          </Button>
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
    );
  }

  return (
    <Button variant="outline" size="sm" asChild>
      <a href={url} target="_blank" rel="noopener noreferrer">
        <CircleHelp className="h-4 w-4" />
        <span className="max-sm:sr-only">{label}</span>
      </a>
    </Button>
  );
}
