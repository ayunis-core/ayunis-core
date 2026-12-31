import { getDomainWithoutSuffix } from 'tldts';

/**
 * Compares the name of the registrable domain, so that `yahoo` also covers
 * `yahoo.co.uk` and `mail.yahoo.com`, while `mail` doesn't cover an
 * organization's `mail.stadt-muster.de`.
 */
export function findBlockedEmailProvider(
  email: string,
  blockedProviders: string[],
): string | null {
  const domain = email.slice(email.lastIndexOf('@') + 1);
  const provider = getDomainWithoutSuffix(domain);
  return provider && blockedProviders.includes(provider) ? provider : null;
}
