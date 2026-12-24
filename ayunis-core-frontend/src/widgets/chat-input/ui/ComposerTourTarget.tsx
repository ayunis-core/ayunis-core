import type { ReactNode } from 'react';
import {
  OnboardingTourTarget,
  type TourTargetName,
} from '@/widgets/onboarding';

// The composer's entrance (a 200 ms delay plus a 700 ms lift) must finish
// before the tour measures a target inside it.
const COMPOSER_SETTLE_MS = 900;

/** An onboarding tour handle on a control that enters with the composer. */
export function ComposerTourTarget({
  name,
  settles = true,
  children,
}: Readonly<{ name: TourTargetName; settles?: boolean; children: ReactNode }>) {
  return (
    <OnboardingTourTarget
      name={name}
      settleMs={settles ? COMPOSER_SETTLE_MS : undefined}
    >
      {children}
    </OnboardingTourTarget>
  );
}
