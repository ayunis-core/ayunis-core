import { useEffect, useRef, useState, type ReactElement } from 'react';
import { Megaphone } from 'lucide-react';
import { Link, useLocation } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { cn } from '@ayunis/ui/lib/cn';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@ayunis/ui/components/tooltip';
import { useReleaseNotes } from '@/features/useReleaseNotes';
import { useFeatureToggles } from '@/features/feature-toggles';
import { useUnreadReleaseNoteCount } from '@/features/release-notes';
import config from '@/shared/config';
import {
  railActiveClass,
  railBadgeClass,
  railLinkClass,
} from '@/widgets/app-sidebar/lib/rail-styles';

/**
 * With release notes on, the megaphone opens the product updates page; with
 * routines off it opens the Announcable widget. Waits for the toggles,
 * because the Announcable script cannot be unloaded once injected.
 */
export function ReleaseNotesButton() {
  const { toggles } = useFeatureToggles();
  if (toggles?.releaseNotesEnabled) {
    return <ProductUpdatesBell />;
  }
  if (toggles?.routinesEnabled !== false || !config.features.announcableOrgId) {
    return null;
  }
  return <AnnouncableReleaseNotesButton />;
}

function ButtonFrame({
  label,
  isActive = false,
  children,
}: Readonly<{ label: string; isActive?: boolean; children: ReactElement }>) {
  return (
    <Tooltip>
      <TooltipTrigger
        asChild
        className={cn(railLinkClass, isActive && railActiveClass)}
      >
        {children}
      </TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}

function ProductUpdatesBell() {
  const { t } = useTranslation('release-notes');
  const location = useLocation();
  const { unreadCount } = useUnreadReleaseNoteCount();
  const label = t('bell.label');

  return (
    <ButtonFrame label={label} isActive={location.pathname.startsWith('/news')}>
      <Link to="/news" aria-label={label} data-testid="sidebar-product-updates">
        <Megaphone />
        {unreadCount > 0 && (
          <span
            className={cn(railBadgeClass, 'bg-brand')}
            role="img"
            aria-label={t('bell.unread')}
            data-testid="sidebar-product-updates-unread"
          />
        )}
      </Link>
    </ButtonFrame>
  );
}

function AnnouncableReleaseNotesButton() {
  useReleaseNotes();
  const { t } = useTranslation('release-notes');

  const buttonRef = useRef<HTMLButtonElement>(null);
  const [hasNewReleaseNotes, setHasNewReleaseNotes] = useState(false);

  useEffect(() => {
    const node = buttonRef.current;
    if (!node) return;
    const check = () =>
      setHasNewReleaseNotes(node.dataset.newReleaseNotes === 'true');
    check();
    const observer = new MutationObserver(check);
    observer.observe(node, {
      attributes: true,
      attributeFilter: ['data-new-release-notes'],
    });
    return () => observer.disconnect();
  }, []);

  return (
    <ButtonFrame label={t('bell.label')}>
      <button ref={buttonRef} id="updates-button" aria-label={t('bell.label')}>
        <Megaphone />
        {hasNewReleaseNotes && (
          <span className={cn(railBadgeClass, 'bg-red-500')} />
        )}
      </button>
    </ButtonFrame>
  );
}
