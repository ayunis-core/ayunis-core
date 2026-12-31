export function isInviteExpired(expiresAt: Date, now: Date): boolean {
  return expiresAt <= now;
}
