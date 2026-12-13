import { request as apiRequest } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';
import { config } from '../config';
import {
  confirmEmail,
  isLoggedIn,
  login,
  registerOrg,
} from '../clients/api/auth.client';
import { permitFirstLanguageModelAsDefault } from '../clients/api/models.client';
import type { DefaultModel } from '../clients/api/models.client';
import { skipOnboarding } from '../clients/api/onboarding.client';
import { MailcatcherClient } from '../clients/mailcatcher.client';
import { generatedApi } from '../clients/api/generated-api';
import { acceptInvite } from '../clients/api/invites.client';
import { createSuperAdminOrg } from '../clients/api/super-admin-orgs.client';
import { CreateBulkInviteItemDtoRole } from '../clients/generated/ayunisCoreAPI.schemas';

export interface OrgAdmin {
  email: string;
  password: string;
  name: string;
}

export interface OrgContext {
  orgId: string;
  orgName: string;
  admin: OrgAdmin;
  storageState: string;
  defaultModel: DefaultModel;
}

async function confirmEmailIfRequired(
  api: APIRequestContext,
  admin: OrgAdmin,
): Promise<void> {
  if (await isLoggedIn(api)) return;

  const mail = new MailcatcherClient(api, config.mailURL);
  const token = await mail.extractLinkToken(admin.email, '/confirm-email');
  await confirmEmail(api, token);
  await login(api, admin.email, admin.password);
}

function orgAdmin(uniqueKey: string): OrgAdmin {
  return {
    email: `e2e-admin-${uniqueKey}@e2e.local`,
    password: 'E2e-Password-1',
    name: `E2E Admin ${uniqueKey}`,
  };
}

async function registerConfirmedOrg(
  api: APIRequestContext,
  uniqueKey: string,
): Promise<{ admin: OrgAdmin; orgName: string }> {
  const admin = orgAdmin(uniqueKey);
  const orgName = `E2E Org ${uniqueKey}`;
  await registerOrg(api, {
    email: admin.email,
    password: admin.password,
    orgName,
    userName: admin.name,
  });
  await confirmEmailIfRequired(api, admin);
  return { admin, orgName };
}

/**
 * The admin of a brand-new organization, logged in through its own API
 * context: no models, no profile, the org setup still due. The caller
 * disposes `api`.
 */
export async function createNewOrgAdminSession(
  uniqueKey: string,
): Promise<{ api: APIRequestContext; admin: OrgAdmin; orgName: string }> {
  const api = await apiRequest.newContext({ baseURL: config.apiURL });
  try {
    return { api, ...(await registerConfirmedOrg(api, uniqueKey)) };
  } catch (error) {
    await api.dispose();
    throw error;
  }
}

/** Readies the logged-in admin of a new organization like a worker org's. */
async function setUpOrgAdmin(
  api: APIRequestContext,
  admin: OrgAdmin,
  orgName: string,
  storageStatePath: string,
): Promise<OrgContext> {
  const defaultModel = await permitFirstLanguageModelAsDefault(api);
  await skipOnboarding(api);
  const currentUser = await generatedApi.authenticationControllerMe({ api });
  await api.storageState({ path: storageStatePath });
  return {
    orgId: currentUser.orgId,
    orgName,
    admin,
    storageState: storageStatePath,
    defaultModel,
  };
}

export async function createOrg(
  uniqueKey: string,
  storageStatePath: string,
): Promise<OrgContext> {
  const api = await apiRequest.newContext({ baseURL: config.apiURL });
  try {
    const { admin, orgName } = await registerConfirmedOrg(api, uniqueKey);
    return await setUpOrgAdmin(api, admin, orgName, storageStatePath);
  } finally {
    await api.dispose();
  }
}

/**
 * An organization a super admin created, so unlike a self-registered one it
 * has no trial, with an admin who joined by invitation.
 */
export async function createOrgWithoutTrial(
  superAdminApi: APIRequestContext,
  uniqueKey: string,
  storageStatePath: string,
): Promise<OrgContext> {
  const admin = orgAdmin(uniqueKey);
  const orgName = `E2E Org ${uniqueKey}`;
  const org = await createSuperAdminOrg(superAdminApi, orgName);
  await generatedApi.superAdminInvitesControllerCreateBulk(
    org.id,
    {
      invites: [
        { email: admin.email, role: CreateBulkInviteItemDtoRole.admin },
      ],
    },
    { api: superAdminApi },
  );
  const api = await apiRequest.newContext({ baseURL: config.apiURL });
  try {
    const mail = new MailcatcherClient(api, config.mailURL);
    await acceptInvite(api, {
      inviteToken: await mail.extractLinkToken(admin.email, '/accept-invite'),
      userName: admin.name,
      password: admin.password,
      hasAcceptedMarketing: false,
    });
    await login(api, admin.email, admin.password);
    return await setUpOrgAdmin(api, admin, orgName, storageStatePath);
  } finally {
    await api.dispose();
  }
}
