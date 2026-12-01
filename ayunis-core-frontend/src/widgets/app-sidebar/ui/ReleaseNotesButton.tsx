import { Megaphone } from 'lucide-react';
import { Link, useLocation } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { SidebarMenuButton } from '@ayunis/ui/components/sidebar';
import { useFeatureToggles } from '@/features/feature-toggles';
import { useUnreadReleaseNoteCount } from '@/features/release-notes';

/** With release notes on, the megaphone opens the product updates page. */
export function ReleaseNotesButton() {
  const { toggles } = useFeatureToggles();
  if (!toggles?.releaseNotesEnabled) return null;
  return <ProductUpdatesBell />;
}

function ProductUpdatesBell() {
  const { t } = useTranslation('release-notes');
  const location = useLocation();
  const { unreadCount } = useUnreadReleaseNoteCount();

  return (
    <SidebarMenuButton
      asChild
      className="relative size-8 flex-shrink-0"
      size="sm"
      isActive={location.pathname.startsWith('/news')}
    >
      <Link
        to="/news"
        aria-label={t('bell.label')}
        title={t('bell.label')}
        data-testid="sidebar-product-updates"
      >
        <Megaphone className="size-4" />
        {unreadCount > 0 && (
          <span
            className="absolute top-1 right-1 size-2 rounded-full bg-brand"
            role="img"
            aria-label={t('bell.unread')}
            data-testid="sidebar-product-updates-unread"
          />
        )}
      </Link>
    </SidebarMenuButton>
  );
}
