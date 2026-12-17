import type { CSSProperties } from 'react';
import { ImageOff } from 'lucide-react';
import { cn } from '@ayunis/ui/lib/cn';
import { placementStyle, type Placement } from './placement';

export interface SlideImageProps extends Placement {
  /** The name the image is bound to the deck with. */
  readonly name: string;
  readonly alt?: string;
  readonly className?: string;
  readonly style?: CSSProperties;
}

/** The app sets the inner document's language to its own. */
function missingLabel(name: string): string {
  return document.documentElement.lang.startsWith('de')
    ? `Bild „${name}“`
    : `Image “${name}”`;
}

/**
 * Decks cannot bind images yet, so every image shows its placeholder: a box
 * of the image's size that names it.
 */
export function SlideImage({
  name,
  alt,
  className,
  style,
  ...placement
}: SlideImageProps) {
  return (
    <div
      role="img"
      aria-label={alt ?? name}
      data-slide-image={name}
      className={cn('ayunis-slide-image-missing', className)}
      style={{ ...placementStyle(placement), ...style }}
    >
      <ImageOff aria-hidden className="ayunis-slide-image-icon" />
      <span>{missingLabel(name)}</span>
    </div>
  );
}
