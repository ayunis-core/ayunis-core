import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// tailwind-merge only knows Tailwind's default theme scales; the design
// system's own shadow and easing names must be registered so a per-usage
// `shadow-none` or `ease-linear` replaces them instead of being outranked.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      shadow: [
        'control-hover',
        'window',
        'knob',
        'tooltip',
        'primary',
        'destructive',
      ],
      ease: ['soft'],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
