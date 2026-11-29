import type { ReactNode } from 'react';
import { cn } from '@ayunis/ui/lib/cn';
import type { StagePosition } from '@/widgets/release-keynote/lib/stagePosition';

/** One scene, stacked on the others; only the active one is interactive. */
export function KeynoteStage({
  position,
  aboveArtwork,
  children,
}: Readonly<{
  position: StagePosition;
  /** Keeps the scene clear of the artwork along the bottom of the card. */
  aboveArtwork: boolean;
  children: ReactNode;
}>) {
  const active = position === 'active';
  return (
    <section
      aria-hidden={!active}
      inert={!active}
      className={cn(
        'absolute inset-0 flex flex-col overflow-y-auto px-6 pt-20 sm:px-14 transition-[opacity,transform,filter] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transform-none sm:px-12',
        aboveArtwork ? 'pb-[calc(var(--keynote-h)*0.36)]' : 'pb-24',
        active && 'scale-100 opacity-100',
        position === 'before' &&
          'pointer-events-none scale-[0.96] opacity-0 blur-sm',
        position === 'after' && 'pointer-events-none scale-[1.03] opacity-0',
      )}
    >
      {/* Auto margins centre the scene but let a tall one scroll from its top. */}
      <div className="m-auto flex w-full min-w-0 justify-center *:min-w-0">
        {children}
      </div>
    </section>
  );
}
