import type { OpenPanel } from '@openpanel/web';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MeResponseDto } from '@ayunis/api-client/schemas';
import { createOpenPanel, trackOpenPanelEvent } from './client';
import {
  clearOpenPanelIdentity,
  identifyOpenPanelUser,
  setOpenPanelOnboardingStage,
} from './identity';

let client: OpenPanel | null = null;

type SentRequest = {
  type: string;
  payload: {
    name?: string;
    profileId?: string;
    groups?: string[];
    groupIds?: string[];
    properties?: Record<string, unknown>;
  };
};

const userA: MeResponseDto = {
  id: 'user-a-uuid',
  orgId: 'org-a-uuid',
  email: 'anna@gemeinde-a.de',
  name: 'Anna Amsel',
  role: 'admin',
  systemRole: 'super_admin',
  scopes: [],
};

const userB: MeResponseDto = {
  id: 'user-b-uuid',
  orgId: 'org-b-uuid',
  email: 'bernd@stadt-b.de',
  name: 'Bernd Bussard',
  role: 'user',
  systemRole: 'customer',
  scopes: [],
};

const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(
  () =>
    Promise.resolve(
      new Response(
        JSON.stringify({ deviceId: 'device', sessionId: 'session' }),
      ),
    ),
);

function createClient(options: { disabled: boolean }): OpenPanel {
  const created = createOpenPanel({
    apiUrl: 'https://analytics.test',
    clientId: 'client',
    production: !options.disabled,
    surface: 'web',
  });
  if (!created) throw new Error('OpenPanel is configured');
  return created;
}

async function sentRequests(): Promise<SentRequest[]> {
  await new Promise((resolve) => setTimeout(resolve, 0));
  return fetchMock.mock.calls.map(
    ([, init]) => JSON.parse(init.body as string) as SentRequest,
  );
}

function tracked(requests: SentRequest[]) {
  return requests
    .filter((request) => request.type === 'track')
    .map(({ payload }) => ({
      name: payload.name,
      profileId: payload.profileId,
      groups: payload.groups,
      role: payload.properties?.role,
      system_role: payload.properties?.system_role,
      onboarding_stage: payload.properties?.onboarding_stage,
      surface: payload.properties?.surface,
    }));
}

describe('OpenPanel identity', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    client = createClient({ disabled: false });
  });

  afterEach(() => {
    clearOpenPanelIdentity(client);
    client = null;
    fetchMock.mockClear();
    vi.unstubAllGlobals();
  });

  it('attributes the next user to their own profile and org after a logout on the same browser, still from the same surface', async () => {
    identifyOpenPanelUser(client, userA);
    trackOpenPanelEvent(client, 'workspace_created');
    clearOpenPanelIdentity(client);
    client?.screenView('/login');
    identifyOpenPanelUser(client, userB);
    client?.screenView('/chat');
    trackOpenPanelEvent(client, 'workspace_created');

    const requests = await sentRequests();
    expect(tracked(requests)).toEqual([
      {
        name: 'workspace_created',
        profileId: userA.id,
        groups: [userA.orgId],
        role: 'admin',
        system_role: 'super_admin',
        onboarding_stage: undefined,
        surface: 'web',
      },
      {
        name: 'screen_view',
        profileId: undefined,
        groups: undefined,
        role: undefined,
        system_role: undefined,
        onboarding_stage: undefined,
        surface: 'web',
      },
      {
        name: 'screen_view',
        profileId: userB.id,
        groups: [userB.orgId],
        role: 'user',
        system_role: 'customer',
        onboarding_stage: undefined,
        surface: 'web',
      },
      {
        name: 'workspace_created',
        profileId: userB.id,
        groups: [userB.orgId],
        role: 'user',
        system_role: 'customer',
        onboarding_stage: undefined,
        surface: 'web',
      },
    ]);
    const afterLogout = JSON.stringify(requests.slice(3));
    expect(afterLogout).not.toContain(userA.id);
    expect(afterLogout).not.toContain(userA.orgId);
  });

  it('sends the user UUID as the profile and the org UUID as the group and its name', async () => {
    identifyOpenPanelUser(client, userA);

    const requests = await sentRequests();
    expect(requests).toEqual([
      {
        type: 'group',
        payload: { id: userA.orgId, type: 'organization', name: userA.orgId },
      },
      {
        type: 'assign_group',
        payload: { groupIds: [userA.orgId], profileId: userA.id },
      },
    ]);
    const everything = JSON.stringify(requests);
    expect(everything).not.toContain(userA.email);
    expect(everything).not.toContain(userA.name);
  });

  it('starts a fresh profile when a different user resolves without a logout', async () => {
    identifyOpenPanelUser(client, userA);
    identifyOpenPanelUser(client, userB);
    trackOpenPanelEvent(client, 'workspace_created');

    expect(tracked(await sentRequests())).toEqual([
      expect.objectContaining({
        profileId: userB.id,
        groups: [userB.orgId],
        role: 'user',
        system_role: 'customer',
      }),
    ]);
  });

  it('never applies an onboarding stage derived for a user other than the identified one', async () => {
    identifyOpenPanelUser(client, userA);
    setOpenPanelOnboardingStage(client, userB.id, 'completed');
    trackOpenPanelEvent(client, 'workspace_created');
    setOpenPanelOnboardingStage(client, userA.id, 'started');
    trackOpenPanelEvent(client, 'workspace_created');

    expect(
      tracked(await sentRequests()).map((event) => event.onboarding_stage),
    ).toEqual([undefined, 'started']);
  });

  it('sends the profile and group once per identity across navigations', async () => {
    identifyOpenPanelUser(client, userA);
    identifyOpenPanelUser(client, userA);
    identifyOpenPanelUser(client, userA);

    const requests = await sentRequests();
    expect(requests.map((request) => request.type)).toEqual([
      'group',
      'assign_group',
    ]);
  });

  it('sends nothing from a disabled client outside production', async () => {
    client = createClient({ disabled: true });

    identifyOpenPanelUser(client, userA);
    trackOpenPanelEvent(client, 'workspace_created');
    clearOpenPanelIdentity(client);

    expect(await sentRequests()).toEqual([]);
  });

  it('does nothing without a configured client', async () => {
    client = null;

    expect(() => {
      identifyOpenPanelUser(client, userA);
      clearOpenPanelIdentity(client);
    }).not.toThrow();
    expect(await sentRequests()).toEqual([]);
  });

  it('does not surface a throwing SDK call to login or logout', () => {
    const throwing = createClient({ disabled: false });
    throwing.clear = () => {
      throw new Error('sdk bug');
    };
    throwing.identify = () => {
      throw new Error('sdk bug');
    };
    client = throwing;

    expect(() => identifyOpenPanelUser(client, userA)).not.toThrow();
    expect(() => clearOpenPanelIdentity(client)).not.toThrow();
  });
});
