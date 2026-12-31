import type { UUID } from 'crypto';

export function identityMatchesUser(
  identity: { orgId: UUID; email: string; emailVerified: boolean },
  user: { orgId: UUID; email: string },
): boolean {
  return (
    identity.emailVerified &&
    identity.orgId === user.orgId &&
    normalizeEmail(identity.email) === normalizeEmail(user.email)
  );
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
