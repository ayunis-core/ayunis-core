import { PiiText as PiiTokens } from '#/shared/ui/markdown/index.ts';

/**
 * Plain text with the thread's masked values in place of their
 * `{{pii:...}}` tokens, revealable inside `Thread.Root`.
 */
export function PiiText({
  className,
  children,
}: Readonly<{ className?: string; children: string }>) {
  return (
    <span className={className} data-pii-text="">
      <PiiTokens>{children}</PiiTokens>
    </span>
  );
}
