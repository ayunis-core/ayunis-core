const ANSWER_TEXT = '[data-copyable="true"]';

/**
 * Whether a copy inside an assistant message copied selected text that starts
 * and ends in the message's answer text, rather than in a tool card, a form
 * field or outside the message.
 */
export function copiesAnswerText(
  message: Element,
  selection: Selection | null,
): boolean {
  if (!selection || selection.rangeCount === 0) return false;
  if (!selection.toString().trim()) return false;
  const first = selection.getRangeAt(0);
  const last = selection.getRangeAt(selection.rangeCount - 1);
  return (
    isAnswerText(message, first.startContainer) &&
    isAnswerText(message, last.endContainer)
  );
}

/** A `copy` handler for an assistant message that reports copied answer text. */
export function handleAnswerTextCopy(onCopied: () => void) {
  return ({ currentTarget }: { readonly currentTarget: Element }) => {
    if (
      copiesAnswerText(
        currentTarget,
        currentTarget.ownerDocument.getSelection(),
      )
    ) {
      onCopied();
    }
  };
}

function isAnswerText(message: Element, node: Node): boolean {
  const element = node instanceof Element ? node : node.parentElement;
  const answerText = element?.closest(ANSWER_TEXT);
  return answerText ? message.contains(answerText) : false;
}
