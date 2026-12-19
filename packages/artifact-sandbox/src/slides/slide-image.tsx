import type { CSSProperties } from 'react';
import { ImageOff } from 'lucide-react';
import { cn } from '@ayunis/ui/lib/cn';
import { useImage } from '../images/use-image';
import { placementStyle, type Placement } from './placement';

export interface SlideImageProps extends Placement {
  /** The name the image is bound to the deck with. */
  readonly name: string;
  readonly alt?: string;
  /** cover fills the box and crops; contain shows the whole image. */
  readonly fit?: 'cover' | 'contain';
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
 * An image bound to the deck, in a box of the given size. While the images
 * load the box stays empty; an image the deck doesn't have shows a
 * placeholder that names it.
 */
export function SlideImage({
  name,
  alt,
  fit = 'cover',
  className,
  style,
  ...placement
}: SlideImageProps) {
  const image = useImage(name);
  const box = { ...placementStyle(placement), ...style };
  if (image.status === 'ready' && image.src !== null) {
    return (
      <img
        src={image.src}
        alt={alt ?? name}
        data-slide-image={name}
        className={cn('ayunis-slide-image', className)}
        style={{ ...box, objectFit: fit }}
      />
    );
  }
  if (image.status === 'loading') {
    return (
      <div
        aria-hidden
        data-slide-image={name}
        className={cn('ayunis-slide-image-loading', className)}
        style={box}
      />
    );
  }
  return (
    <div
      role="img"
      aria-label={alt ?? name}
      data-slide-image={name}
      data-slide-image-missing=""
      className={cn('ayunis-slide-image-missing', className)}
      style={box}
    >
      <ImageOff aria-hidden className="ayunis-slide-image-icon" />
      <span>{missingLabel(name)}</span>
    </div>
  );
}
