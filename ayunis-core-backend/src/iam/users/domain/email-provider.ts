/**
 * Compares only the first label of the domain, so that `gmail` also covers
 * `gmail.de`.
 */
export function findBlockedEmailProvider(
  email: string,
  blockedProviders: string[],
): string | null {
  const provider = email.split('@')[1]?.split('.')[0].toLowerCase();
  return provider && blockedProviders.includes(provider) ? provider : null;
}
