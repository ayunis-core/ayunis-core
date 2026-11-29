import { useSceneCopy } from '@/widgets/release-keynote/lib/useSceneCopy';
import { Reveal } from '@/widgets/release-keynote/ui/Reveal';
import type { SceneProps } from './scene-props';

export function StatementScene({
  keynoteKey,
  scene,
  active,
}: Readonly<SceneProps<'statement'>>) {
  const copy = useSceneCopy(keynoteKey, scene.id);
  return (
    <div className="flex max-w-4xl flex-col items-center gap-6 text-center">
      <Reveal active={active} delay={150}>
        <p className="to-brand from-brand/60 bg-linear-to-b bg-clip-text px-[0.06em] text-[6.5rem] leading-none font-semibold tracking-[-0.06em] text-transparent tabular-nums sm:text-[11rem] lg:text-[14rem]">
          {copy('value')}
        </p>
      </Reveal>
      <Reveal active={active} delay={500}>
        <p className="max-w-2xl text-2xl leading-snug font-medium tracking-[-0.02em] text-balance sm:text-4xl">
          {copy('label')}
        </p>
      </Reveal>
    </div>
  );
}
