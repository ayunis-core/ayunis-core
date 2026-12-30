import type { RefObject } from 'react';
import type { AgentRunUnit } from '#/widgets/timeline/index.ts';
import {
  ReadAloudButton,
  hasSpeakableText,
} from '#/features/read-aloud/index.ts';

/** Read aloud for a finished answer that has text to read. */
export function ReadAloudAction({
  unit,
  contentRef,
  className,
}: Readonly<{
  unit: AgentRunUnit;
  contentRef: RefObject<HTMLDivElement | null>;
  className?: string;
}>) {
  const canRead =
    !unit.isStreaming &&
    unit.blocks.some(
      (block) => block.kind === 'text' && hasSpeakableText(block.content.text),
    );
  return canRead ? (
    <ReadAloudButton
      messageKey={unit.key}
      contentRef={contentRef}
      className={className}
    />
  ) : null;
}
