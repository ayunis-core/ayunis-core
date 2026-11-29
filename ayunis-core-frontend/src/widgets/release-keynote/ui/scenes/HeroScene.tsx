import { Sparkles } from 'lucide-react';
import { useSceneCopy } from '@/widgets/release-keynote/lib/useSceneCopy';
import { Reveal } from '@/widgets/release-keynote/ui/Reveal';
import type { SceneProps } from './scene-props';

export function HeroScene({
  keynoteKey,
  scene,
  active,
}: Readonly<SceneProps<'hero'>>) {
  const copy = useSceneCopy(keynoteKey, scene.id);
  return (
    <div className="flex max-w-5xl flex-col items-center gap-6 text-center">
      <Reveal active={active} delay={150}>
        <p className="text-brand inline-flex items-center gap-2 text-base font-semibold tracking-wide sm:text-lg">
          <Sparkles aria-hidden className="size-[1.1em] fill-current" />
          {copy('eyebrow')}
        </p>
      </Reveal>
      <Reveal active={active} delay={350}>
        <h2 className="release-keynote-headline px-[0.04em] pb-2 text-7xl leading-[0.95] font-semibold tracking-[-0.045em] text-balance sm:text-8xl lg:text-[10rem]">
          {copy('headline')}
        </h2>
      </Reveal>
      <Reveal active={active} delay={650}>
        <p className="text-muted-foreground max-w-2xl text-xl leading-snug text-balance sm:text-2xl lg:text-3xl">
          {copy('subline')}
        </p>
      </Reveal>
    </div>
  );
}
