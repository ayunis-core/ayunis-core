const MAX_LENGTH = 1500;
const MAX_STACK_FRAMES = 3;
// The runtime's libraries load from the app's URL; the artifact's code has none.
const LIBRARY_FRAME = /https?:\/\//;

/**
 * The message with the first stack frames of the artifact's own code. The
 * sandbox reports `message\nstack`; a stack starts with the error's type and
 * message, which then replaces the bare message.
 */
export function shortenSandboxError(error: string): string {
  const [message = '', ...rest] = error.split('\n');
  const header = rest[0]?.trim() ?? '';
  const hasHeader = header !== '' && header.endsWith(message.trim());
  const stack = hasHeader ? rest.slice(1) : rest;
  const frames = stack
    .filter((line) => line.trim() !== '' && !LIBRARY_FRAME.test(line))
    .slice(0, MAX_STACK_FRAMES)
    .map((line) => `  ${line.trim()}`);
  const text = [hasHeader ? header : message, ...frames].join('\n');
  return text.length > MAX_LENGTH ? `${text.slice(0, MAX_LENGTH)}…` : text;
}
