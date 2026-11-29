import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import { cn } from '@ayunis/ui/lib/cn';
import { useSceneCopy } from '@/widgets/release-keynote/lib/useSceneCopy';
import type { useSceneNavigation } from '@/widgets/release-keynote/lib/useSceneNavigation';
import type { KeynoteScene } from '@/widgets/release-keynote/model/release-keynote';

type SceneNavigation = ReturnType<typeof useSceneNavigation>;
type FinaleTarget = Extract<KeynoteScene, { type: 'finale' }>['to'];

interface KeynoteDockProps {
  keynoteKey: string;
  scenes: KeynoteScene[];
  navigation: SceneNavigation;
  onTry: (to: FinaleTarget) => void;
  onLeave: () => void;
}

/**
 * Everything you do in a keynote sits in one floating capsule: back, where
 * you are, the one thing to do next, and a way out. On the closing scene the
 * next step turns into its call to action and Skip into Later.
 */
export function KeynoteDock({
  keynoteKey,
  scenes,
  navigation,
  onTry,
  onLeave,
}: Readonly<KeynoteDockProps>) {
  const { t } = useTranslation('release-keynotes');
  const scene = scenes[navigation.index];
  const finale = scene.type === 'finale' ? scene : undefined;
  return (
    <nav
      aria-label={t('player.progress')}
      className="absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-white/70 bg-white/75 p-1.5 shadow-[0_14px_40px_-12px_rgb(0_0_0/0.3)] backdrop-blur-xl"
    >
      <Button
        variant="ghost"
        size="icon"
        className="rounded-full"
        disabled={navigation.index === 0}
        onClick={navigation.previous}
        aria-label={t('player.previous')}
      >
        <ChevronLeft />
      </Button>
      <KeynoteDots count={scenes.length} navigation={navigation} />
      {finale ? (
        <FinaleActions
          keynoteKey={keynoteKey}
          scene={finale}
          onTry={onTry}
          onLeave={onLeave}
        />
      ) : (
        <StepActions
          last={navigation.index === scenes.length - 1}
          onNext={navigation.next}
          onLeave={onLeave}
        />
      )}
    </nav>
  );
}

function StepActions({
  last,
  onNext,
  onLeave,
}: Readonly<{ last: boolean; onNext: () => void; onLeave: () => void }>) {
  const { t } = useTranslation('release-keynotes');
  return (
    <>
      <Button
        key="next"
        size="sm"
        className="animate-in fade-in zoom-in-95 h-9 rounded-full px-4 duration-300"
        onClick={last ? onLeave : onNext}
        data-testid="release-keynote-next"
      >
        {last ? t('player.done') : t('player.next')}
        <ChevronRight />
      </Button>
      {!last && (
        <SecondaryAction onClick={onLeave} testId="release-keynote-skip">
          {t('player.skip')}
        </SecondaryAction>
      )}
    </>
  );
}

function FinaleActions({
  keynoteKey,
  scene,
  onTry,
  onLeave,
}: Readonly<{
  keynoteKey: string;
  scene: Extract<KeynoteScene, { type: 'finale' }>;
  onTry: (to: FinaleTarget) => void;
  onLeave: () => void;
}>) {
  const copy = useSceneCopy(keynoteKey, scene.id);
  return (
    <>
      <Button
        key="try"
        size="sm"
        className="bg-brand text-brand-foreground hover:bg-brand/90 animate-in fade-in zoom-in-95 h-9 rounded-full px-4 shadow-[0_6px_20px_-6px_var(--brand)] duration-300"
        onClick={() => onTry(scene.to)}
        data-testid="release-keynote-try"
      >
        {copy('cta')}
        <ArrowRight />
      </Button>
      <SecondaryAction onClick={onLeave} testId="release-keynote-later">
        {copy('dismiss')}
      </SecondaryAction>
    </>
  );
}

function SecondaryAction({
  onClick,
  testId,
  children,
}: Readonly<{ onClick: () => void; testId: string; children: string }>) {
  return (
    <>
      <span aria-hidden className="bg-foreground/10 mx-0.5 h-5 w-px" />
      <Button
        key={children}
        variant="ghost"
        size="sm"
        className="text-muted-foreground animate-in fade-in h-9 rounded-full px-3 duration-300"
        onClick={onClick}
        data-testid={testId}
      >
        {children}
      </Button>
    </>
  );
}

function KeynoteDots({
  count,
  navigation,
}: Readonly<{ count: number; navigation: SceneNavigation }>) {
  const { t } = useTranslation('release-keynotes');
  return (
    <div className="flex items-center gap-1.5 px-1.5">
      {Array.from({ length: count }, (_, index) => (
        <button
          key={index}
          type="button"
          aria-label={t('player.goTo', { current: index + 1, total: count })}
          aria-current={index === navigation.index ? 'step' : undefined}
          onClick={() => navigation.setIndex(index)}
          className={cn(
            'h-2 rounded-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]',
            index === navigation.index
              ? 'bg-foreground w-7'
              : 'bg-foreground/20 hover:bg-foreground/40 w-2',
            index < navigation.index && 'bg-foreground/45',
          )}
        />
      ))}
    </div>
  );
}
