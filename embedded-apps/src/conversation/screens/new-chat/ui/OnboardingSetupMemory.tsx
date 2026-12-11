import { useTranslation } from 'react-i18next';
import { History, ShieldCheck, UserRound } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from '@ayunis/ui/components/item';
import type { ChatOnboardingOrgSetup } from '@/conversation/shared/config/chat-config.ts';
import { useSetupAnswer } from '@/conversation/screens/new-chat/model/use-setup-answer.ts';
import { OnboardingSetupHeading } from '@/conversation/screens/new-chat/ui/OnboardingSetupHeading';

const BENEFITS = [
  { key: 'role', Icon: UserRound },
  { key: 'history', Icon: History },
  { key: 'control', Icon: ShieldCheck },
] as const;

function MemoryBenefits() {
  const { t } = useTranslation('chat');
  return (
    <div className="onboarding-curtain__benefits">
      {BENEFITS.map(({ key, Icon }) => (
        <Item key={key} variant="outline" className="bg-background text-left">
          <ItemMedia variant="icon">
            <Icon />
          </ItemMedia>
          <ItemContent>
            <ItemTitle>
              {t(`newChat.onboardingWelcome.setup.memory.${key}.title`)}
            </ItemTitle>
            <ItemDescription>
              {t(`newChat.onboardingWelcome.setup.memory.${key}.description`)}
            </ItemDescription>
          </ItemContent>
        </Item>
      ))}
    </div>
  );
}

/** The admin decides whether the organization's models get memory. */
export function OnboardingSetupMemory({
  setup,
  onDone,
}: Readonly<{ setup: ChatOnboardingOrgSetup; onDone: () => void }>) {
  const { t } = useTranslation('chat');
  const { saving, submit } = useSetupAnswer(setup.complete, onDone);
  return (
    <section className="onboarding-curtain__screen onboarding-curtain__setup">
      <OnboardingSetupHeading
        title={t('newChat.onboardingWelcome.setup.memory.title')}
        description={t('newChat.onboardingWelcome.setup.memory.description')}
      />
      <MemoryBenefits />
      <div className="onboarding-curtain__actions">
        <p className="text-muted-foreground text-sm">
          {t('newChat.onboardingWelcome.setup.memory.hint')}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button
            size="lg"
            variant="outline"
            disabled={saving}
            onClick={() => submit(false)}
            data-testid="onboarding-setup-memory-off"
          >
            {t('newChat.onboardingWelcome.setup.memory.decline')}
          </Button>
          <Button
            size="lg"
            disabled={saving}
            onClick={() => submit(true)}
            data-testid="onboarding-setup-memory-on"
          >
            {t('newChat.onboardingWelcome.setup.memory.accept')}
          </Button>
        </div>
      </div>
    </section>
  );
}
