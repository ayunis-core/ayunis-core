import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@ayunis/ui/lib/cn';

const EASE_OUT = 'ease-[cubic-bezier(0.22,1,0.36,1)]';

interface RevealProps {
  active: boolean;
  /** Milliseconds after the scene comes in; leaving is always immediate. */
  delay?: number;
  variant?: 'text' | 'media';
  className?: string;
  children: ReactNode;
}

export function Reveal({
  active,
  delay = 0,
  variant = 'text',
  className,
  children,
}: Readonly<RevealProps>) {
  const style: CSSProperties = {
    transitionDelay: active ? `${delay}ms` : '0ms',
  };
  return (
    <div
      style={style}
      className={cn(
        'transition-[opacity,transform,filter] motion-reduce:transform-none motion-reduce:transition-opacity',
        EASE_OUT,
        variant === 'text' ? 'duration-[900ms]' : 'duration-[1200ms]',
        active && 'translate-y-0 scale-100 opacity-100 blur-none',
        !active &&
          (variant === 'text'
            ? 'translate-y-6 opacity-0 blur-[6px]'
            : 'translate-y-12 scale-[0.94] opacity-0'),
        className,
      )}
    >
      {children}
    </div>
  );
}
