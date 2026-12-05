import { useTranslation } from 'react-i18next';
import { SidebarTrigger } from '@ayunis/ui/components/sidebar';
import AppLayout from '@/layouts/app-layout';
import { useSkillMarketplaceUrl } from '@/features/marketplace';

/**
 * The marketplace website inside Core. It brings its own navigation, so the
 * page has no sub-menu and no header of its own; on mobile a bar keeps the
 * app navigation reachable.
 */
export default function MarketplacePage() {
  const { t } = useTranslation('common');
  const marketplaceUrl = useSkillMarketplaceUrl();

  return (
    <AppLayout fullBleed>
      <div className="flex items-center p-2 md:hidden">
        <SidebarTrigger />
      </div>
      {marketplaceUrl && (
        <iframe
          src={marketplaceUrl}
          title={t('sidebar.marketplace')}
          className="min-h-0 w-full flex-1 border-0 bg-background"
          data-testid="marketplace-frame"
        />
      )}
    </AppLayout>
  );
}
