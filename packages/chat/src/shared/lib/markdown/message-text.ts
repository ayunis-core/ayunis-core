/**
 * Marks a rendered node that says something else in a message to the model
 * than on screen: the attribute value replaces it, and an empty value leaves
 * it out. A masked value is its token, so the original never leaves the chat.
 */
export const MESSAGE_TEXT_ATTRIBUTE = 'data-message-text';

/** What a rendered node says in a message, as one line. */
export function messageText(node: Element): string {
  const clone = node.cloneNode(true) as Element;
  clone.querySelectorAll(`[${MESSAGE_TEXT_ATTRIBUTE}]`).forEach((part) => {
    part.replaceWith(part.getAttribute(MESSAGE_TEXT_ATTRIBUTE) ?? '');
  });
  return clone.textContent.replace(/\s+/g, ' ').trim();
}
