import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import { useSidebar } from '@ayunis/ui/components/sidebar';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@ayunis/ui/components/tooltip';

/** Collapses the sub-menu next to the rail or expands it again (Cmd+B). */
export function SidebarToggleButton({
  disabled = false,
}: Readonly<{
  /** An area without a sub-menu has nothing to expand. */
  disabled?: boolean;
}>) {
  const { t } = useTranslation('common');
  const { state, toggleSidebar } = useSidebar();
  const isExpanded = state === 'expanded';
  const label = isExpanded ? t('sidebar.collapse') : t('sidebar.expand');
  const Icon = isExpanded ? PanelLeftClose : PanelLeftOpen;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleSidebar}
          disabled={disabled}
          aria-label={label}
          aria-expanded={isExpanded}
          data-testid="sidebar-toggle"
        >
          <Icon />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}
