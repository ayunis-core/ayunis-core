import { useSceneCopy } from '@/widgets/release-keynote/lib/useSceneCopy';
import { KeynoteMediaFrame } from '@/widgets/release-keynote/ui/KeynoteMediaFrame';
import { Reveal } from '@/widgets/release-keynote/ui/Reveal';
import type { SceneProps } from './scene-props';

export function FeatureScene({
  keynoteKey,
  scene,
  active,
}: Readonly<SceneProps<'feature'>>) {
  const copy = useSceneCopy(keynoteKey, scene.id);
  return (
    <div className="flex w-full max-w-6xl flex-col items-center gap-8 text-center sm:gap-12">
      <div className="flex max-w-3xl flex-col items-center gap-4">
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
      <Reveal active={active} delay={550} variant="media" className="w-full">
        <KeynoteMediaFrame
          media={scene.media}
          alt={copy('alt')}
          active={active}
          className="max-h-[calc(var(--keynote-h)-22rem)] min-h-40"
        />
      </Reveal>
    </div>
  );
}
