import { useEffect, useRef } from 'react';
import { cn } from '@ayunis/ui/lib/cn';
import type { KeynoteMedia } from '@/widgets/release-keynote/model/release-keynote';

interface KeynoteMediaFrameProps {
  media: KeynoteMedia;
  alt: string;
  active: boolean;
  className?: string;
}

export function KeynoteMediaFrame({
  media,
  alt,
  active,
  className,
}: Readonly<KeynoteMediaFrameProps>) {
  const { src } = media;
  const mediaClassName = cn('block h-auto w-auto max-w-full', className);

  return (
    <div className="border-border/70 bg-card mx-auto w-fit max-w-full overflow-hidden rounded-[1.75rem] border shadow-[0_40px_100px_-30px_rgb(0_0_0/0.28)]">
      {media.kind === 'video' ? (
        <KeynoteVideo
          src={src}
          label={alt}
          active={active}
          className={mediaClassName}
        />
      ) : (
        <img src={src} alt={alt} className={mediaClassName} />
      )}
    </div>
  );
}

function KeynoteVideo({
  src,
  label,
  active,
  className,
}: Readonly<{
  src: string;
  label: string;
  active: boolean;
  className: string;
}>) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (active) {
      video.currentTime = 0;
      void video.play().catch(() => undefined);
    } else {
      video.pause();
    }
  }, [active]);

  return (
    <video
      ref={ref}
      src={src}
      aria-label={label}
      className={className}
      muted
      loop
      playsInline
      preload="auto"
    />
  );
}
