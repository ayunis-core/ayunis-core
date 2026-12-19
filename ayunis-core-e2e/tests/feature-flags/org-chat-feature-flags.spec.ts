import { randomUUID } from 'node:crypto';
import type { APIRequestContext } from '@playwright/test';
import { login } from '../../src/clients/api/auth.client';
import {
  NO_MEMORY,
  chat,
  createChat,
  defaultModel,
  reportMemory,
} from '../../src/clients/api/memory.client';
import { setMemoryAccess } from '../../src/clients/api/models.client';
import { getOnboardingStage } from '../../src/clients/api/onboarding.client';
import {
  OPARL_TOOL_NOT_OFFERED,
  callOparlTool,
  findOparlCatalogBody,
  linkOparlBodies,
} from '../../src/clients/api/oparl.client';
import { createRecording } from '../../src/clients/api/recordings.client';
import { requestThreadCreation } from '../../src/clients/api/threads.client';
import { reportToolGroups } from '../../src/clients/api/tool-groups.client';
import { setOrgFeatureFlag } from '../../src/clients/database.client';
import { createApiContext } from '../../src/factories/api-context.factory';
import { createOrg, type OrgContext } from '../../src/factories/org.factory';
import { expect, test } from '../../src/fixtures/test';

// Same database, served by the backend that leaves FEATURE_RECORDINGS_ENABLED,
// FEATURE_MEMORY_ENABLED and FEATURE_SLIDE_DECKS_ENABLED unset, so the org
// settings decide, and sets
// FEATURE_OPARL_ENABLED=false (see .github/workflows/e2e-tests.yml).
const flagsApiUrl =
  process.env.E2E_RECORDINGS_DISABLED_API_URL ??
  process.env.E2E_RECORDINGS_DISABLED_BASE_URL ??
  'http://localhost:3003';

interface FlagsOrg {
  org: OrgContext;
  api: APIRequestContext;
  modelId: string;
}

/** A fresh org whose default model has memory access and a linked council body. */
async function chatReadyOrg(name: string): Promise<FlagsOrg> {
  const org = await createOrg(
    `chat-flags-${name}-${randomUUID().slice(0, 8)}`,
    test.info().outputPath(`chat-flags-${name}-org.json`),
  );
  const api = await createApiContext({ cookies: [], origins: [] });
  await login(api, org.admin.email, org.admin.password);
  // Through the main backend, which has memory and OParl on for every org.
  const modelId = (await defaultModel(api)).id;
  await setMemoryAccess(api, modelId, true);
  const body = await findOparlCatalogBody(api, 'Ortsgemeinde Beispielhausen');
  await linkOparlBodies(api, [body.id]);
  return { org, api, modelId };
}

/** What a chat and the onboarding of the org get on the flags backend. */
async function chatFeatures({ org, api, modelId }: FlagsOrg) {
  const recording = await createRecording(api, {
    ownerType: 'personal',
    name: `Gemeinderat ${org.orgName}`,
  });
  const recordingChat = await requestThreadCreation(
    api,
    {
      modelId,
      origin: { kind: 'recording', recordingId: recording.id },
    },
    flagsApiUrl,
  );
  const { stage } = await getOnboardingStage(api, flagsApiUrl);
  const { groups } = await reportToolGroups(
    api,
    await createChat(api),
    flagsApiUrl,
  );
  const recordingList = await chat(
    api,
    await createChat(api),
    'E2E list recordings',
    flagsApiUrl,
  );
  return {
    memory: await reportMemory(api, await createChat(api), flagsApiUrl),
    // The mock model answers so when the chat offers no recording_list.
    recordingTools: recordingList !== 'recording-list::unavailable',
    recordingChat: recordingChat.status(),
    onboarding: stage !== null,
    slideDecks: groups.includes('slide_decks'),
    dashboards: groups.includes('interactive_artifacts'),
    oparl: await callOparlTool(
      api,
      await createChat(api),
      'oparl_list',
      { type: 'organizations' },
      flagsApiUrl,
    ),
  };
}

test('Memory, Recordings and slide decks switched on for one org reach the chats and onboarding of that org only, while server config keeps OParl off for it and dashboards stay on for both', async () => {
  test.setTimeout(180_000);
  const orgA = await chatReadyOrg('a');
  const orgB = await chatReadyOrg('b');
  const closed = {
    memory: NO_MEMORY,
    recordingTools: false,
    recordingChat: 404,
    onboarding: false,
    slideDecks: false,
    dashboards: true,
    oparl: OPARL_TOOL_NOT_OFFERED,
  };
  try {
    expect(await chatFeatures(orgA)).toEqual(closed);

    for (const flag of [
      'recordingsEnabled',
      'memoryEnabled',
      'slideDecksEnabled',
      'oparlEnabled',
    ]) {
      await setOrgFeatureFlag(orgA.org.orgId, flag, true);
    }

    expect(await chatFeatures(orgA)).toEqual({
      memory: expect.objectContaining({ tools: 'get_memory,set_memory' }),
      recordingTools: true,
      recordingChat: 201,
      onboarding: true,
      slideDecks: true,
      dashboards: true,
      oparl: OPARL_TOOL_NOT_OFFERED,
    });
    expect(await chatFeatures(orgB)).toEqual(closed);
    // The main backend, with OParl on in server config, offers it to org A.
    expect(
      await callOparlTool(orgA.api, await createChat(orgA.api), 'oparl_list', {
        type: 'organizations',
      }),
    ).toContain('Bau- und Umweltausschuss');
  } finally {
    await orgA.api.dispose();
    await orgB.api.dispose();
  }
});
