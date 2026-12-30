import { messageText } from '#/shared/lib/markdown/message-text.ts';

/** Marks an item's text, next to its checkbox. */
export const CHECK_TEXT_ATTRIBUTE = 'data-check-text';

/** The checklist items on screen inside a visual, as a message names them. */
export function tickedAndOpen(visual: Element | null | undefined) {
  const ticked: string[] = [];
  const open: string[] = [];
  visual?.querySelectorAll(`[${CHECK_TEXT_ATTRIBUTE}]`).forEach((item) => {
    const isTicked = item.getAttribute(CHECK_TEXT_ATTRIBUTE) === 'ticked';
    // They are listed in one sentence.
    const text = messageText(item).replace(/[.,;]$/, '');
    (isTicked ? ticked : open).push(text);
  });
  return { ticked, open };
}
