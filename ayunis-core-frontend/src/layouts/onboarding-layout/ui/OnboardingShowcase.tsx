import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pause, Play } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import peoplePhoto from '@/shared/assets/brand/auth-people-stat.jpg';
import { CUSTOMER_COUNT } from '@/layouts/onboarding-layout/model/showcase-content';
import { ShowcasePausedContext } from '@/layouts/onboarding-layout/lib/showcase-motion';
import { LogoMarquee } from './LogoMarquee';
import { ShowcaseSlider } from './ShowcaseSlider';

export function OnboardingShowcase() {
  const { t } = useTranslation('auth');
  const [paused, setPaused] = useState(false);
  const toggleLabel = paused
    ? t('onboardingLayout.playAnimation')
    : t('onboardingLayout.pauseAnimation');

  return (
    <ShowcasePausedContext.Provider value={paused}>
      <div
        data-paused={paused || undefined}
        className="onboarding-aurora relative h-full w-full min-w-0 flex-1 overflow-hidden rounded-xl"
      >
        <div aria-hidden="true" className="absolute inset-0">
          <img
            src={peoplePhoto}
            alt={t('onboardingLayout.imageAlt')}
            className="onboarding-kenburns h-full w-full object-cover"
          />
        </div>

        <div
          aria-hidden="true"
          className="absolute inset-0 z-10 flex items-center justify-center px-10"
        >
          <ShowcaseSlider />
        </div>

        <div
          aria-hidden="true"
          className="onboarding-rise absolute inset-x-0 bottom-0 z-10 flex flex-col items-center gap-4 px-10 pb-10 [animation-delay:300ms]"
        >
          <span className="text-sm font-medium text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.3)]">
            {t('onboardingLayout.logosCaption', { customers: CUSTOMER_COUNT })}
          </span>
          <LogoMarquee />
        </div>

        <Button
          type="button"
          variant="secondary"
          size="icon-sm"
          className="absolute top-4 right-4 z-20 rounded-full"
          aria-label={toggleLabel}
          title={toggleLabel}
          data-testid="onboarding-showcase-pause"
          onClick={() => setPaused((current) => !current)}
        >
          {paused ? <Play /> : <Pause />}
        </Button>
      </div>
    </ShowcasePausedContext.Provider>
  );
}
