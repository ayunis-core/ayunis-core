import { useEffect, useRef, useState } from 'react';
import { Megaphone } from 'lucide-react';
import { useLocation } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import { useReleaseNotes } from '@/features/useReleaseNotes';
import { useFeatureToggles } from '@/features/feature-toggles';
import { useUnreadReleaseNoteCount } from '@/features/release-notes';
import config from '@/shared/config';
import { RailBadge, RailLink, RailTooltip } from './RailLink';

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

function ProductUpdatesBell() {
  const { t } = useTranslation('release-notes');
  const location = useLocation();
  const { unreadCount } = useUnreadReleaseNoteCount();

  return (
    <RailLink
      to="/news"
      label={t('bell.label')}
      icon={Megaphone}
      isActive={location.pathname.startsWith('/news')}
      testId="sidebar-product-updates"
      badge={
        unreadCount > 0 && (
          <RailBadge
            label={t('bell.unread')}
            testId="sidebar-product-updates-unread"
          />
        )
      }
    />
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
    <RailTooltip
      label={t('bell.label')}
      badge={hasNewReleaseNotes && <RailBadge />}
    >
      <Button
        ref={buttonRef}
        id="updates-button"
        variant="ghost"
        size="icon"
        aria-label={t('bell.label')}
      >
        <Megaphone />
      </Button>
    </RailTooltip>
  );
}
