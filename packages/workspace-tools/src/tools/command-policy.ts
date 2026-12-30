/**
 * Allowed and forbidden command patterns. They catch mistakes before a
 * command runs; they are not a security boundary, since a shell offers many
 * ways to express the same command.
 */
export function compilePatterns(patterns: readonly RegExp[]): RegExp[] {
  // Without the stateful flags, test() does not depend on earlier calls.
  return patterns.map(
    (pattern) => new RegExp(pattern.source, pattern.flags.replace(/[gy]/g, '')),
  );
}

export function commandRefusal(
  command: string,
  allowed: readonly RegExp[],
  forbidden: readonly RegExp[],
): string | undefined {
  const hit = forbidden.find((pattern) => pattern.test(command));
  if (hit !== undefined) {
    return `Command refused before running: it matches the forbidden command pattern ${String(hit)} set by the environment's host. Do not try to work around this restriction.`;
  }
  if (allowed.length > 0 && !allowed.some((pattern) => pattern.test(command))) {
    return `Command refused before running: it matches none of the allowed command patterns set by the environment's host: ${allowed.map(String).join(', ')}.`;
  }
  return undefined;
}
