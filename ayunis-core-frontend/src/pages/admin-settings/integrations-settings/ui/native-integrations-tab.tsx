import { useIsFeatureEnabled } from '@/features/feature-toggles';
import { ConnectionsSection } from './connections-section';
import { OparlSection } from './oparl-section';

export function NativeIntegrationsTab() {
  const isConnectorsEnabled = useIsFeatureEnabled('connectorsEnabled');
  const isOparlEnabled = useIsFeatureEnabled('oparlEnabled');

  return (
    <div className="space-y-6">
      <ConnectionsSection connectorsEnabled={isConnectorsEnabled} />
      {isOparlEnabled && <OparlSection />}
    </div>
  );
}
