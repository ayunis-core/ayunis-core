import type { APIRequestContext } from '@playwright/test';
import { generatedApi } from '../../src/clients/api/generated-api';
import {
  getArtifactData,
  listThreadArtifacts,
} from '../../src/clients/api/artifacts.client';
import { getEffectiveDefaultModel } from '../../src/clients/api/models.client';
import { callToolInThread } from '../../src/clients/api/runs.client';
import { uploadThreadCsv } from '../../src/clients/api/threads.client';
import type { ArtifactDataResponseDto } from '../../src/clients/generated/ayunisCoreAPI.schemas';
import { createMemberSession } from '../../src/factories/user.factory';
import { test, expect } from '../../src/fixtures/test';

const DASHBOARD_CODE = 'function App() { return <h1>Bürgerbüro</h1>; }';

async function createChat(
  api: APIRequestContext,
  workspaceId?: string,
): Promise<string> {
  const model = await getEffectiveDefaultModel(api);
  if (!model) throw new Error('The member has no default model');
  const thread = await generatedApi.threadsControllerCreate(
    { modelId: model.id, isAnonymous: false, workspaceId },
    { api },
  );
  return thread.id;
}

/** Calls a tool through the mock model and returns the artifact it created. */
async function createArtifact(
  api: APIRequestContext,
  threadId: string,
  tool: string,
  args: Record<string, unknown>,
): Promise<string> {
  const run = await callToolInThread(api, threadId, tool, args);
  const artifacts = await listThreadArtifacts(api, threadId);
  if (artifacts.length !== 1) {
    throw new Error(`${tool} created no artifact: ${run.slice(-500)}`);
  }
  return artifacts[0].id;
}

async function uploadReadyCsv(
  api: APIRequestContext,
  threadId: string,
  csv: string,
): Promise<string> {
  const upload = await uploadThreadCsv(api, threadId, 'wartezeiten.csv', csv);
  expect(upload.ok()).toBe(true);
  const [created] = (await upload.json()) as { id: string }[];
  await expect
    .poll(
      async () =>
        (
          await generatedApi.threadSourcesControllerGetThreadSources(threadId, {
            api,
          })
        ).find((source) => source.id === created.id)?.status,
      { timeout: 30_000 },
    )
    .toBe('ready');
  return created.id;
}

function statuses(data: ArtifactDataResponseDto): Record<string, string> {
  return Object.fromEntries(data.datasets.map((d) => [d.name, d.status]));
}

test('serves dashboard data to its owner only and resolves a linked spreadsheet with the viewer’s own access', async ({
  api,
  mail,
}) => {
  test.setTimeout(120_000);
  const suffix = `${Date.now()}`;
  const owner = await createMemberSession(api, mail, `datasets-owner-${suffix}`);
  const colleague = await createMemberSession(
    api,
    mail,
    `datasets-colleague-${suffix}`,
  );
  try {
    const workspace = await generatedApi.workspacesControllerCreate(
      { name: `Bürgerbüro ${suffix}`, icon: 'building-2' },
      { api },
    );
    const membership = {
      userIds: [owner.member.id, colleague.member.id],
      role: 'user' as const,
    };
    await generatedApi.workspaceMembersControllerAdd(workspace.id, membership, {
      api,
    });

    const workspaceChat = await createChat(owner.api, workspace.id);
    const spreadsheetId = await createArtifact(
      owner.api,
      workspaceChat,
      'create_spreadsheet',
      {
        title: 'Haushalt',
        columns: ['Posten', 'Betrag'],
        rows: [
          ['Personal', 1200],
          ['Sachkosten', 300],
          ['Summe', '=SUM(B2:B3)'],
        ],
      },
    );

    const personalChat = await createChat(owner.api);
    const sourceId = await uploadReadyCsv(
      owner.api,
      personalChat,
      'Standort,Minuten\nRathaus,12\nNord,18\n',
    );
    const dashboardId = await createArtifact(
      owner.api,
      personalChat,
      'create_jsx',
      {
        title: 'Bürgerbüro',
        content: DASHBOARD_CODE,
        datasets: [
          { name: 'wartezeiten', data_source_id: sourceId },
          { name: 'haushalt', spreadsheet_artifact_id: spreadsheetId },
          { name: 'ziele', columns: ['Kennzahl', 'Ziel'], rows: [['Minuten', 15]] },
        ],
      },
    );

    await expect(getArtifactData(colleague.api, dashboardId)).rejects.toThrow(
      /\(HTTP 404\)/,
    );

    const data = await getArtifactData(owner.api, dashboardId);
    expect(data.datasets).toEqual([
      expect.objectContaining({
        name: 'wartezeiten',
        origin: 'upload',
        rows: [
          ['Rathaus', 12],
          ['Nord', 18],
        ],
      }),
      expect.objectContaining({
        name: 'haushalt',
        origin: 'spreadsheet',
        status: 'available',
        rows: [
          ['Personal', 1200],
          ['Sachkosten', 300],
          ['Summe', 1500],
        ],
      }),
      expect.objectContaining({ name: 'ziele', status: 'available' }),
    ]);

    await generatedApi.threadSourcesControllerRemoveSource(
      personalChat,
      sourceId,
      { api: owner.api },
    );
    expect(statuses(await getArtifactData(owner.api, dashboardId))).toEqual({
      wartezeiten: 'available',
      haushalt: 'available',
      ziele: 'available',
    });

    await generatedApi.workspaceMembersControllerRemove(
      workspace.id,
      owner.member.id,
      { api },
    );
    expect(statuses(await getArtifactData(owner.api, dashboardId))).toEqual({
      wartezeiten: 'available',
      haushalt: 'unavailable',
      ziele: 'available',
    });

    await generatedApi.workspaceMembersControllerAdd(
      workspace.id,
      { userIds: [owner.member.id], role: 'user' },
      { api },
    );
    expect(statuses(await getArtifactData(owner.api, dashboardId))).toEqual({
      wartezeiten: 'available',
      haushalt: 'available',
      ziele: 'available',
    });

    await generatedApi.threadsControllerDelete(workspaceChat, {
      api: owner.api,
    });
    expect(statuses(await getArtifactData(owner.api, dashboardId))).toEqual({
      wartezeiten: 'available',
      haushalt: 'unavailable',
      ziele: 'available',
    });
  } finally {
    await owner.api.dispose();
    await colleague.api.dispose();
  }
});
