import { useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@ayunis/ui/lib/cn';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@ayunis/ui/components/dialog';
import { stagePosition } from '@/widgets/release-keynote/lib/stagePosition';
import { useKeynoteEntrance } from '@/widgets/release-keynote/lib/useKeynoteEntrance';
import { useKeynoteExit } from '@/widgets/release-keynote/lib/useKeynoteExit';
import { usePointerGlow } from '@/widgets/release-keynote/lib/usePointerGlow';
import { useSceneNavigation } from '@/widgets/release-keynote/lib/useSceneNavigation';
import type {
  KeynoteScene,
  ReleaseKeynote,
} from '@/widgets/release-keynote/model/release-keynote';
import { KeynoteArtwork } from './KeynoteArtwork';
import { KeynoteDock } from './KeynoteChrome';
import { KeynoteSceneView } from './KeynoteSceneView';
import { KeynoteStage } from './KeynoteStage';

type FinaleTarget = Extract<KeynoteScene, { type: 'finale' }>['to'];

const DEFAULT_ARTWORK = '/release-keynotes/city-watercolor.webp';
const EASE_OUT = 'ease-[cubic-bezier(0.22,1,0.36,1)]';

interface KeynotePlayerProps {
  keynote: ReleaseKeynote;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onTry: (to: FinaleTarget) => void;
}

export function KeynotePlayer({
  keynote,
  open,
  onOpenChange,
  onTry,
}: Readonly<KeynotePlayerProps>) {
  const { t } = useTranslation('release-keynotes');
  const { scenes, key } = keynote;
  const navigation = useSceneNavigation(scenes.length, open);
  const entrance = useKeynoteEntrance(open);
  const closeDialog = useCallback(() => onOpenChange(false), [onOpenChange]);
  const { exit, leave } = useKeynoteExit(open, closeDialog);
  const revealed = entrance === 'revealed';
  const frameRef = useRef<HTMLDivElement>(null);
  usePointerGlow(frameRef, revealed);
  const tryIt = (to: FinaleTarget) => {
    onTry(to);
    leave();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && leave()}>
      <DialogContent
        showCloseButton={false}
        // The scenes are read, not filled in: no control should look selected.
        onOpenAutoFocus={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => {
          event.preventDefault();
          leave();
        }}
        data-testid="release-keynote"
        data-release-keynote=""
        className="top-0 left-0 flex h-dvh w-screen max-w-none translate-x-0 translate-y-0 items-center justify-center gap-0 rounded-none border-0 bg-transparent p-0 shadow-none data-[state=closed]:animate-none data-[state=open]:animate-none sm:max-w-none"
      >
        <DialogTitle className="sr-only">
          {t(`keynotes.${key}.title`)}
        </DialogTitle>
        <DialogDescription className="sr-only">
          {t('player.description')}
        </DialogDescription>
        <KeynoteBackdrop
          blurred={entrance !== 'hidden' && exit !== 'unfrosting'}
        />
        <div
          ref={frameRef}
          className={cn(
            'relative w-[min(80rem,calc(100vw-1rem))] rounded-[2.75rem] border border-white/50 bg-white/20 p-2.5 shadow-[0_60px_160px_-20px_rgb(0_0_0/0.6),inset_0_1px_0_rgb(255_255_255/0.6)] backdrop-blur-2xl transition-[opacity,transform,filter] motion-reduce:transform-none sm:w-[min(80rem,calc(100vw-4rem))] sm:p-3 dark:border-white/15 dark:bg-white/10 dark:shadow-[0_60px_160px_-20px_rgb(0_0_0/0.9),inset_0_1px_0_rgb(255_255_255/0.15)]',
            'will-change-[opacity,transform,filter]',
            cardEntering(entrance, exit),
            exit !== 'idle' && 'pointer-events-none',
          )}
        >
          <div aria-hidden className="release-keynote-halo" />
          <div aria-hidden className="release-keynote-ring" />
          <div className="release-keynote-card theme-core text-foreground relative overflow-hidden rounded-[2.1rem] bg-(--keynote-paper) shadow-[0_1px_2px_rgb(0_0_0/0.08)]">
            <KeynoteArtwork
              src={keynote.artwork ?? DEFAULT_ARTWORK}
              revealed={revealed}
              sceneIndex={navigation.index}
              prominent={textStaysOnPaper(scenes[navigation.index])}
            />
            {scenes.map((scene, sceneIndex) => (
              <KeynoteStage
                key={scene.id}
                position={stagePosition(sceneIndex, navigation.index)}
                aboveArtwork={textStaysOnPaper(scene)}
              >
                <KeynoteSceneView
                  keynoteKey={key}
                  scene={scene}
                  active={revealed && sceneIndex === navigation.index}
                />
              </KeynoteStage>
            ))}
            <KeynoteDock
              keynoteKey={key}
              scenes={scenes}
              navigation={navigation}
              onTry={tryIt}
              onLeave={leave}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The card rises in, and dissolves on the way out: it softens, swells a
 * touch and fades, rather than being pushed away.
 */
function cardEntering(
  entrance: ReturnType<typeof useKeynoteEntrance>,
  exit: ReturnType<typeof useKeynoteExit>['exit'],
): string {
  if (exit !== 'idle') {
    return 'scale-[1.03] opacity-0 blur-xl duration-[1200ms] ease-[cubic-bezier(0.4,0,0.2,1)]';
  }
  if (entrance === 'revealed') {
    return `translate-y-0 scale-100 opacity-100 blur-none duration-[1100ms] ${EASE_OUT}`;
  }
  return 'translate-y-10 scale-[0.98] opacity-0 blur-none';
}

/**
 * Every scene but the large-media one keeps its words above the artwork, on
 * plain paper; behind that one the artwork fades back.
 */
function textStaysOnPaper(scene: KeynoteScene | undefined): boolean {
  return scene?.type !== 'feature';
}

/** The app stays visible behind the keynote: softened, warmed, still there. */
function KeynoteBackdrop({ blurred }: Readonly<{ blurred: boolean }>) {
  return (
    <div
      aria-hidden
      className={cn(
        // Fading a constant frost is composited; animating its radius is not.
        'absolute inset-0 bg-(--keynote-veil) backdrop-blur-md transition-opacity ease-in-out will-change-[opacity]',
        blurred
          ? 'opacity-100 duration-[1400ms]'
          : 'opacity-0 duration-[2000ms]',
      )}
    />
  );
}
