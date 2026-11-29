import { cn } from '@ayunis/ui/lib/cn';
import { useSceneCopy } from '@/widgets/release-keynote/lib/useSceneCopy';
import { KeynoteMediaFrame } from '@/widgets/release-keynote/ui/KeynoteMediaFrame';
import { Reveal } from '@/widgets/release-keynote/ui/Reveal';
import type { SceneProps } from './scene-props';

export function SplitScene({
  keynoteKey,
  scene,
  active,
}: Readonly<SceneProps<'split'>>) {
  const copy = useSceneCopy(keynoteKey, scene.id);
  const mediaFirst = scene.mediaSide === 'start';
  return (
    <div className="grid w-full max-w-6xl items-center gap-10 lg:grid-cols-[5fr_7fr] lg:gap-16">
      <div
        className={cn(
          'flex min-w-0 flex-col gap-5 text-center lg:text-left',
          mediaFirst && 'lg:order-last',
        )}
      >
        <Reveal active={active} delay={100}>
          <p className="text-brand text-sm font-semibold tracking-wide sm:text-base">
            {copy('eyebrow')}
          </p>
        </Reveal>
        <Reveal active={active} delay={250}>
          <h2 className="release-keynote-headline pb-1 text-4xl leading-[1.05] font-semibold tracking-[-0.035em] text-balance sm:text-6xl">
            {copy('headline')}
          </h2>
        </Reveal>
        <Reveal active={active} delay={400}>
          <p className="text-muted-foreground text-lg leading-snug text-balance sm:text-xl">
            {copy('body')}
          </p>
        </Reveal>
      </div>
      <Reveal active={active} delay={300} variant="media" className="min-w-0">
        <KeynoteMediaFrame
          media={scene.media}
          alt={copy('alt')}
          active={active}
          className="max-h-[calc(var(--keynote-h)*0.64-6rem)]"
        />
      </Reveal>
    </div>
  );
}
