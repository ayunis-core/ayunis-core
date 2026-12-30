import type { VisualIcon, VisualTone } from '@ayunis/visual-answers';
import { Badge } from '@ayunis/ui/components/badge';
import { cn } from '@ayunis/ui/lib/cn';
import { NOT_CONTENT } from '#/shared/lib/copy-excluded.ts';
import { ICONS } from './visual-icons';
import type { VisualProps } from './visual-element';

/*
 * The stylesheet's `.prose` rules are unlayered, so utilities on elements it
 * styles (headings, paragraphs, lists) need `!` to win.
 */

/** The bordered surface of every visual. */
export const SURFACE =
  'min-w-0 rounded-xl border border-border bg-surface text-sm wrap-anywhere';

/**
 * Breaks a word that doesn't fit at a syllable, as the visual's `lang` says.
 * `--unbroken` is up to how many letters a word fits anyway, so that it wraps
 * as a whole. The hyphens are only drawn: no text, copy or message has them.
 */
export const HYPHENATED =
  'hyphens-auto [hyphenate-limit-chars:var(--unbroken,12)_4_4]';

/** A title is wide enough for most words, even on a phone. */
export const TITLE_HYPHENATED = cn(HYPHENATED, '[--unbroken:20]');

/** The surface of a chart and of its placeholder, which must match it. */
export const CHART_SURFACE = cn(
  SURFACE,
  'flex flex-col gap-4 py-4 [&>[data-slot]]:px-4',
);

/**
 * Markdown inside a surface: no outer margins, and tables with hairlines
 * that scroll rather than break words.
 */
export const CONTENT = cn(
  'min-w-0 [&>*:first-child]:mt-0! [&>*:last-child]:mb-0!',
  '[&_table]:my-1! [&_table]:wrap-normal [&_thead]:border-border! [&_tr]:border-border! [&_tbody_tr:last-child]:border-b-0!',
);

export const TONES: Readonly<Record<VisualTone, string>> = {
  neutral: 'bg-fill-strong text-muted-foreground',
  info: 'bg-accent text-primary-soft-foreground',
  success: 'bg-success/15 text-success-foreground',
  warning: 'bg-warning/15 text-warning-foreground',
  danger: 'bg-destructive/12 text-destructive-foreground',
};

export function IconTile({
  icon,
  tone = 'info',
}: Readonly<{ icon: VisualIcon; tone?: VisualTone }>) {
  const Icon = ICONS[icon];
  return (
    <span
      {...NOT_CONTENT}
      aria-hidden="true"
      className={cn(
        'flex size-8 shrink-0 items-center justify-center rounded-lg',
        TONES[tone],
      )}
    >
      <Icon className="size-4" />
    </span>
  );
}

export function VisualHeader({
  icon,
  tone,
  children,
}: VisualProps<'visual-header'>) {
  return (
    <div className="flex items-start gap-3">
      {icon && <IconTile icon={icon} tone={tone} />}
      <div
        className={cn(
          'flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-1.5 *:my-0',
          icon && 'min-h-8',
        )}
      >
        {children}
      </div>
    </div>
  );
}

export function VisualTitle({ children }: VisualProps<'visual-title'>) {
  return (
    <h4
      className={cn(
        TITLE_HYPHENATED,
        'm-0! min-w-0 text-sm font-semibold leading-snug!',
      )}
    >
      {children}
    </h4>
  );
}

export function VisualBody({ children }: VisualProps<'visual-body'>) {
  return <div className={CONTENT}>{children}</div>;
}

export function VisualBadges({ children }: VisualProps<'visual-badges'>) {
  return <div className="my-2 flex flex-wrap gap-1.5">{children}</div>;
}

export function VisualBadge({ tone, children }: VisualProps<'visual-badge'>) {
  return (
    <Badge
      className={cn(
        'max-w-full shrink whitespace-normal border-transparent',
        TONES[tone],
      )}
    >
      {children}
    </Badge>
  );
}
