import { randomUUID } from 'node:crypto';
import type { APIRequestContext, Browser, Locator } from '@playwright/test';
import { generatedApi } from '../../src/clients/api/generated-api';
import { permitEmbeddingModel } from '../../src/clients/api/models.client';
import {
  createRecording,
  requestRecordingSpeakerRename,
} from '../../src/clients/api/recordings.client';
import { addTeamMember } from '../../src/clients/api/teams.client';
import { createRecordingAccessFixture } from '../../src/factories/recording-access.factory';
import {
  listRecordingsInNewChat,
  uploadSearchableAudio,
} from '../../src/flows/recording-search.flow';
import { test, expect } from '../../src/fixtures/test';

// The transcription contract server answers with speaker_0 (Speaker 1) and
// speaker_1 (Speaker 2).

async function openAs(browser: Browser, api: APIRequestContext) {
  const context = await browser.newContext({
    storageState: await api.storageState(),
  });
  return { context, page: await context.newPage() };
}

/** The names of the given recordings the answer lists, in its order. */
async function listedIn(
  answer: Locator,
  names: readonly string[],
): Promise<string[]> {
  const text = await answer.innerText();
  expect(text).toMatch(/recording-list::\d+/);
  return names
    .filter((name) => text.includes(name))
    .sort((a, b) => text.indexOf(a) - text.indexOf(b));
}

test('recording_list finds readable recordings by name, speaker and upload time, newest first; never another user’s, a foreign team’s or another workspace’s recording', async ({
  browser,
  mail,
}) => {
  test.setTimeout(300_000);
  const key = randomUUID().slice(0, 8);
  const fixture = await createRecordingAccessFixture(
    key,
    mail,
    test.info().outputPath('recording-list-org.json'),
  );
  const { admin, outsider, team } = fixture;
  const adminSession = await openAs(browser, admin.api);
  const outsiderSession = await openAs(browser, outsider.api);
  const adminPage = adminSession.page;
  const outsiderPage = outsiderSession.page;
  try {
    await permitEmbeddingModel(admin.api);
    const council = await createRecording(admin.api, {
      ownerType: 'personal',
      name: `Gemeinderat März ${key}`,
    });
    const committee = await createRecording(admin.api, {
      ownerType: 'team',
      teamId: team.id,
      name: `Bauausschuss ${key}`,
    });
    const [retreatSpace, otherSpace] = await Promise.all(
      [`Klausur ${key}`, `Kasse ${key}`].map((name) =>
        generatedApi.workspacesControllerCreate(
          { name, icon: 'building-2' },
          { api: admin.api },
        ),
      ),
    );
    const retreat = await createRecording(admin.api, {
      ownerType: 'workspace',
      workspaceId: retreatSpace.id,
      name: `Klausurtagung ${key}`,
    });
    const consultation = await createRecording(outsider.api, {
      ownerType: 'personal',
      name: `Sprechstunde ${key}`,
    });
    for (const recording of [council, committee, retreat]) {
      await uploadSearchableAudio(admin.api, recording.id);
    }
    await uploadSearchableAudio(outsider.api, consultation.id);
    expect(
      (
        await requestRecordingSpeakerRename(
          admin.api,
          council.id,
          'speaker_0',
          'Daniel Benner',
        )
      ).status(),
    ).toBe(200);
    const all = [council, committee, retreat, consultation].map(
      ({ name }) => name,
    );
    const listAsAdmin = async (
      list: Parameters<typeof listRecordingsInNewChat>[2] = {},
    ) => listedIn(await listRecordingsInNewChat(adminPage, admin.api, list), all);

    // Without filters: the readable recordings, newest first.
    expect(await listAsAdmin()).toEqual([committee.name, council.name]);

    // By whole words of the recording's name.
    expect(await listAsAdmin({ list: { name: 'gemeinderat' } })).toEqual([
      council.name,
    ]);
    expect(await listAsAdmin({ list: { name: 'Gemeinde' } })).toEqual([]);

    // By a speaker: named by whole words, unnamed as "Speaker N".
    expect(await listAsAdmin({ list: { speaker: 'Benner' } })).toEqual([
      council.name,
    ]);
    expect(await listAsAdmin({ list: { speaker: 'Dan' } })).toEqual([]);
    expect(await listAsAdmin({ list: { speaker: 'Speaker 1' } })).toEqual([
      committee.name,
    ]);
    expect(await listAsAdmin({ list: { speaker: 'speaker 2' } })).toEqual([
      committee.name,
      council.name,
    ]);

    // By upload time, and combined.
    expect(
      await listAsAdmin({ list: { uploadedTo: council.createdAt } }),
    ).toEqual([council.name]);
    expect(
      await listAsAdmin({
        list: { name: 'Bauausschuss', speaker: 'Speaker 1' },
      }),
    ).toEqual([committee.name]);
    expect(
      await listAsAdmin({ list: { name: 'Gemeinderat', speaker: 'Speaker 1' } }),
    ).toEqual([]);

    // A workspace chat adds that workspace's recordings, and no other's.
    expect(await listAsAdmin({ workspaceId: retreatSpace.id })).toEqual([
      retreat.name,
      committee.name,
      council.name,
    ]);
    expect(await listAsAdmin({ workspaceId: otherSpace.id })).toEqual([
      committee.name,
      council.name,
    ]);

    // Another user lists only their own until they join the team.
    const listAsOutsider = async () =>
      listedIn(await listRecordingsInNewChat(outsiderPage, outsider.api), all);
    expect(await listAsOutsider()).toEqual([consultation.name]);
    await addTeamMember(admin.api, team.id, outsider.id);
    expect(await listAsOutsider()).toEqual([consultation.name, committee.name]);
  } finally {
    await adminSession.context.close();
    await outsiderSession.context.close();
    await fixture.dispose();
  }
});
