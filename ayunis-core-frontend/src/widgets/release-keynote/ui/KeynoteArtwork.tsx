import { cn } from '@ayunis/ui/lib/cn';

const EASE_OUT = 'ease-[cubic-bezier(0.22,1,0.36,1)]';

interface KeynoteArtworkProps {
  src: string;
  revealed: boolean;
  sceneIndex: number;
  /** Full colour behind the opening and closing words; faint behind media. */
  prominent: boolean;
}

/**
 * The watercolour city along the bottom of the card. It comes in grey and
 * blooms into colour, as if the world had just changed, and drifts a little
 * with every scene.
 */
export function KeynoteArtwork({
  src,
  revealed,
  sceneIndex,
  prominent,
}: Readonly<KeynoteArtworkProps>) {
  return (
    <div
      aria-hidden
      className={cn(
        'pointer-events-none absolute inset-x-0 bottom-0 h-[40%] overflow-hidden transition-opacity duration-1000 [mask-image:linear-gradient(to_bottom,transparent,black_35%)]',
        prominent ? 'opacity-100' : 'opacity-20',
      )}
    >
      <img
        src={src}
        alt=""
        style={{ transform: `translateX(${-sceneIndex * 1.5}%) scale(1.08)` }}
        className={cn(
          'absolute bottom-0 left-0 h-full w-full object-cover object-bottom mix-blend-multiply transition-[filter,opacity,transform] duration-[2400ms] motion-reduce:transition-none',
          EASE_OUT,
          revealed
            ? 'opacity-100 blur-none grayscale-0 saturate-100'
            : 'opacity-0 blur-sm grayscale',
        )}
      />
    </div>
  );
}
