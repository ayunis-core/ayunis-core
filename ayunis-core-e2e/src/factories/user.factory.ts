import type { APIRequestContext } from '@playwright/test';
import { login } from '../clients/api/auth.client';
import { acceptInvite, inviteUser } from '../clients/api/invites.client';
import {
  dismissWelcomeVideo,
  skipOnboarding,
} from '../clients/api/onboarding.client';
import { findUserByEmail } from '../clients/api/users.client';
import type { MailcatcherClient } from '../clients/mailcatcher.client';
import { CreateInviteDtoRole } from '../clients/generated/ayunisCoreAPI.schemas';
import { createApiContext } from './api-context.factory';

export interface UserContext {
  id: string;
  email: string;
  password: string;
  name: string;
}

export interface CreateUserOptions {
  /** False keeps the onboarding ahead of the user, for onboarding journeys. */
  readonly onboarded?: boolean;
}

export async function createUser(
  api: APIRequestContext,
  mail: MailcatcherClient,
  uniqueKey: string,
  role: CreateInviteDtoRole = CreateInviteDtoRole.user,
  { onboarded = true }: CreateUserOptions = {},
): Promise<UserContext> {
  const user = {
    email: `e2e-lockout-${uniqueKey}@e2e.local`,
    password: 'E2e-Password-1',
    name: `E2E Lockout ${uniqueKey}`,
  };
  await inviteUser(api, user.email, role);
  const inviteToken = await mail.extractLinkToken(user.email, '/accept-invite');
  await acceptInvite(api, {
    inviteToken,
    userName: user.name,
    password: user.password,
    hasAcceptedMarketing: false,
  });
  const createdUser = await findUserByEmail(api, user.email);
  if (!createdUser) throw new Error(`Created user ${user.email} was not found`);
  if (onboarded) await onboard(user.email, user.password);
  return { ...user, id: createdUser.id };
}

async function onboard(email: string, password: string): Promise<void> {
  const userApi = await createApiContext({ cookies: [], origins: [] });
  try {
    await login(userApi, email, password);
    await skipOnboarding(userApi);
  } finally {
    await userApi.dispose();
  }
}

/**
 * A new member of the admin's organization, logged in through its own API
 * context with onboarding dismissed. The caller disposes `api`.
 */
export async function createMemberSession(
  adminApi: APIRequestContext,
  mail: MailcatcherClient,
  uniqueKey: string,
  role: CreateInviteDtoRole = CreateInviteDtoRole.user,
  options: CreateUserOptions = {},
): Promise<{ member: UserContext; api: APIRequestContext }> {
  const member = await createUser(adminApi, mail, uniqueKey, role, options);
  const api = await createApiContext({ cookies: [], origins: [] });
  await login(api, member.email, member.password);
  await dismissWelcomeVideo(api);
  return { member, api };
}
