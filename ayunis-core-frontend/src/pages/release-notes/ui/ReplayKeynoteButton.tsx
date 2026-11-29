import { Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import { useIsFeatureEnabled } from '@/features/feature-toggles';
import {
  newestKeynote,
  RELEASE_KEYNOTES,
  replayReleaseKeynote,
} from '@/widgets/release-keynote';

const keynote = newestKeynote(RELEASE_KEYNOTES);

export function ReplayKeynoteButton() {
  const { t } = useTranslation('release-keynotes');
  const enabled = useIsFeatureEnabled('releaseKeynotesEnabled');
  if (!enabled || !keynote) return null;
  return (
    <Button
      variant="outline"
      size="sm"
      data-testid="release-keynote-replay"
      onClick={() => replayReleaseKeynote(keynote.key)}
    >
      <Play />
      {t('player.replay')}
    </Button>
  );
}
