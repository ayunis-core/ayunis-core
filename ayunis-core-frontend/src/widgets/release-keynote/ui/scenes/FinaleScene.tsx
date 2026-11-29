import { useSceneCopy } from '@/widgets/release-keynote/lib/useSceneCopy';
import { Reveal } from '@/widgets/release-keynote/ui/Reveal';
import type { SceneProps } from './scene-props';

/** Its call to action lives in the dock, which turns into it on this scene. */
export function FinaleScene({
  keynoteKey,
  scene,
  active,
}: Readonly<SceneProps<'finale'>>) {
  const copy = useSceneCopy(keynoteKey, scene.id);
  return (
    <div className="flex max-w-4xl flex-col items-center gap-6 text-center">
      <Reveal active={active} delay={150}>
        <h2 className="release-keynote-headline pb-1 text-5xl leading-[1.02] font-semibold tracking-[-0.04em] text-balance sm:text-7xl">
          {copy('headline')}
        </h2>
      </Reveal>
      <Reveal active={active} delay={350}>
        <p className="text-muted-foreground max-w-2xl text-lg leading-snug text-balance sm:text-2xl">
          {copy('body')}
        </p>
      </Reveal>
    </div>
  );
}
