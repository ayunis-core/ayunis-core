import { ArrowRight, Brain, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from '@ayunis/ui/components/item';
import { cn } from '@ayunis/ui/lib/cn';
import type { OnboardingStage } from '@/shared/api/schemas';
import '@/conversation/screens/new-chat/ui/onboarding-hint.css';

const STAGE_ICON = { welcome: Brain, profile: Brain, first_skill: Sparkles };

interface OnboardingHintProps {
  readonly stage: OnboardingStage;
  readonly disabled: boolean;
  readonly onStart: () => void;
  readonly className?: string;
}

export function OnboardingHint({
  stage,
  disabled,
  onStart,
  className,
}: Readonly<OnboardingHintProps>) {
  const { t } = useTranslation('chat');
  const Icon = STAGE_ICON[stage];

  return (
    <Item
      asChild
      variant="outline"
      className={cn(
        'onboarding-hint w-full bg-background text-left disabled:cursor-not-allowed disabled:opacity-60',
        className,
      )}
    >
      <button
        type="button"
        disabled={disabled}
        onClick={onStart}
        data-testid="new-chat-onboarding-hint"
        data-stage={stage}
      >
        <span className="onboarding-hint__pixels" aria-hidden />
        <ItemMedia variant="icon" className="onboarding-hint__icon">
          <Icon />
        </ItemMedia>
        <ItemContent>
          <ItemTitle className="onboarding-hint__title">
            {t(`newChat.onboardingHint.${stage}.title`)}
          </ItemTitle>
          <ItemDescription className="line-clamp-none">
            {t(`newChat.onboardingHint.${stage}.description`)}
          </ItemDescription>
        </ItemContent>
        <span className="onboarding-hint__go">
          <ArrowRight className="size-4" />
        </span>
      </button>
    </Item>
  );
}
