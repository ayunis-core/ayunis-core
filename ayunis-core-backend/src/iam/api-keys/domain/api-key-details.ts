import {
  ApiKeyExpirationInPastError,
  ApiKeyInvalidInputError,
} from 'src/iam/api-keys/domain/api-key.errors';

export function normalizeKeyName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new ApiKeyInvalidInputError('Name cannot be empty');
  }
  return trimmed;
}

export function normalizeKeyDescription(
  description: string | null,
): string | null {
  return description?.trim() || null;
}

export function assertKeyExpiresInFuture(
  expiresAt: Date | null,
  now: Date,
): void {
  if (expiresAt && expiresAt.getTime() <= now.getTime()) {
    throw new ApiKeyExpirationInPastError();
  }
}
