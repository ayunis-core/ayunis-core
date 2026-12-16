import { randomUUID } from 'node:crypto';
import type { APIRequestContext, Browser, Page } from '@playwright/test';
import {
  getAuthenticatedPrincipalId,
  login,
} from '../../src/clients/api/auth.client';
import { generatedApi } from '../../src/clients/api/generated-api';
import {
  getEffectiveDefaultModel,
  permitEmbeddingModel,
} from '../../src/clients/api/models.client';
import {
  createRecording,
  getRecording,
  getRecordingTranscript,
  requestRecordingUpload,
  uploadRecordingAudio,
} from '../../src/clients/api/recordings.client';
import { createPersonalSkill } from '../../src/clients/api/skills.client';
import { requestSourceUpload } from '../../src/clients/api/source-uploads.client';
import {
  createSuperAdminSubscription,
  e2eSubscriptionBilling,
} from '../../src/clients/api/super-admin-subscriptions.client';
import { createEmptyThread } from '../../src/clients/api/threads.client';
import { addUserCost } from '../../src/clients/database.client';
import { createApiContext } from '../../src/factories/api-context.factory';
import { createSilentWav } from '../../src/factories/audio.factory';
import { createOrg } from '../../src/factories/org.factory';
import { createPdf } from '../../src/factories/pdf.factory';
import { createMemberSession } from '../../src/factories/user.factory';
import { expect, test } from '../../src/fixtures/test';

// The default windows are 8 EUR in 5 hours and 25 EUR in 7 days: 9 EUR an
// hour ago reaches the short one.
const ABOVE_SHORT_WINDOW = { costEur: 9, hoursAgo: 1 };
const PDF = {
  fileName: 'Protokoll.pdf',
  mimeType: 'application/pdf',
  fileSize: 4096,
};
const AUDIO = { fileName: 'sitzung.mp3', mimeType: 'audio/mpeg', fileSize: 4096 };

/** The admin of an organization of their own, on a trial until changed. */
async function createUploader(key: string) {
  const org = await createOrg(key, test.info().outputPath(`${key}.json`));
  const api = await createApiContext({ cookies: [], origins: [] });
  await login(api, org.admin.email, org.admin.password);
  await permitEmbeddingModel(api);
  return { org, api, userId: await getAuthenticatedPrincipalId(api) };
}

async function loginSuperAdmin(): Promise<APIRequestContext> {
  const api = await createApiContext({ cookies: [], origins: [] });
  await login(api, 'admin@demo.local', 'admin');
  return api;
}

async function createThread(api: APIRequestContext) {
  const model = await getEffectiveDefaultModel(api);
  if (!model) throw new Error('No default model is configured');
  return createEmptyThread(api, model.id);
}

/** One upload target of each kind, owned by the principal of `api`. */
async function uploadTargets(api: APIRequestContext, key: string) {
  const [thread, knowledgeBase, skill, recording] = await Promise.all([
    createThread(api),
    generatedApi.knowledgeBasesControllerCreate(
      { ownerType: 'personal', name: `Protokolle ${key}` },
      { api },
    ),
    createPersonalSkill(api, `Bürgeranfragen ${key}`),
    createRecording(api, { ownerType: 'personal', name: `Sitzung ${key}` }),
  ]);
  return [
    ['threads', thread.id, PDF],
    ['knowledge-bases', knowledgeBase.id, PDF],
    ['skills', skill.id, PDF],
    ['recordings', recording.id, AUDIO],
  ] as const;
}

async function uploadCodes(api: APIRequestContext, key: string) {
  const targets = await uploadTargets(api, key);
  return Promise.all(
    targets.map(async ([target, id, file]) => {
      const response = await requestSourceUpload(api, target, id, file);
      if (response.ok()) return response.status();
      return ((await response.json()) as { code: string }).code;
    }),
  );
}

async function openAs(browser: Browser, api: APIRequestContext) {
  const context = await browser.newContext({
    storageState: await api.storageState(),
  });
  return { context, page: await context.newPage() };
}

interface FairUseRefusal {
  code: string;
  metadata: Record<string, unknown> & { availableAt: string };
}

/** Picks a file into `input` and returns the refusal of its upload start. */
async function refusedUpload(
  page: Page,
  input: string,
  path: string,
  file: { name: string; mimeType: string; buffer: Buffer },
): Promise<FairUseRefusal> {
  const response = page.waitForResponse(
    (candidate) =>
      candidate.request().method() === 'POST' &&
      new URL(candidate.url()).pathname === path,
  );
  await page.getByTestId(input).setInputFiles(file);
  const refused = await response;
  expect(refused.status()).toBe(429);
  return (await refused.json()) as FairUseRefusal;
}

/** The time of day the message names, as the page formats it. */
function shownTime(page: Page, availableAt: string): Promise<string> {
  return page.evaluate(
    (iso) =>
      new Intl.DateTimeFormat(document.documentElement.lang, {
        timeStyle: 'short',
      }).format(new Date(iso)),
    availableAt,
  );
}

test('a trial user whose cost reaches a window cannot start a recording, chat, skill or knowledge-base upload and learns when it is possible again, while a colleague below the windows still uploads and upload starts are not counted', async ({
  browser,
  mail,
}) => {
  test.setTimeout(180_000);
  const key = randomUUID().slice(0, 8);
  const uploader = await createUploader(`upload-fair-use-${key}`);
  const colleague = await createMemberSession(
    uploader.api,
    mail,
    `upload-fair-use-${key}`,
  );
  const { context, page } = await openAs(browser, uploader.api);
  try {
    // More starts than the old recording upload limit of five per hour.
    for (let i = 1; i <= 6; i++) {
      const started = await createRecording(uploader.api, {
        ownerType: 'personal',
        name: `Ausschusssitzung ${i}`,
      });
      expect(
        (await requestRecordingUpload(uploader.api, started.id, AUDIO)).status(),
      ).toBe(201);
    }

    await addUserCost({
      userId: uploader.userId,
      orgId: uploader.org.orgId,
      ...ABOVE_SHORT_WINDOW,
    });
    const errorToast = page.locator('[data-sonner-toast][data-type="error"]');

    const recording = await createRecording(uploader.api, {
      ownerType: 'personal',
      name: `Gemeinderat ${key}`,
    });
    await page.goto(`/recordings/${recording.id}`);
    const recordingRefusal = await refusedUpload(
      page,
      'recording-audio-input',
      `/api/recordings/${recording.id}/uploads`,
      {
        name: `gemeinderat-${key}.wav`,
        mimeType: 'audio/wav',
        buffer: createSilentWav(2),
      },
    );
    expect(recordingRefusal).toMatchObject({
      code: 'FAIR_USE_LIMIT_REACHED',
      metadata: { window: 'short' },
    });
    // Users learn only when; amounts and limits stay on the server.
    expect(Object.keys(recordingRefusal.metadata).sort()).toEqual([
      'availableAt',
      'window',
    ]);
    await expect(errorToast).toContainText(
      await shownTime(page, recordingRefusal.metadata.availableAt),
    );

    const { id: threadId } = await createThread(uploader.api);
    await page.goto(`/chats/${threadId}`);
    const chatRefusal = await refusedUpload(
      page,
      'chat-file-upload-input',
      `/api/threads/${threadId}/uploads`,
      {
        name: `antrag-${key}.pdf`,
        mimeType: 'application/pdf',
        buffer: createPdf('Bauantrag', key),
      },
    );
    expect(chatRefusal.code).toBe('FAIR_USE_LIMIT_REACHED');
    await expect(errorToast).toContainText(
      await shownTime(page, chatRefusal.metadata.availableAt),
    );

    expect(await uploadCodes(uploader.api, `${key}-over`)).toEqual(
      Array(4).fill('FAIR_USE_LIMIT_REACHED'),
    );
    expect(await uploadCodes(colleague.api, `${key}-colleague`)).toEqual([
      201, 201, 201, 201,
    ]);
  } finally {
    await context.close();
    await colleague.api.dispose();
    await uploader.api.dispose();
  }
});

test('a recording upload a seat-based user started below the windows is transcribed and summarized although they cross a window before it completes', async () => {
  test.setTimeout(180_000);
  const key = randomUUID().slice(0, 8);
  const uploader = await createUploader(`upload-fair-use-seat-${key}`);
  const superAdmin = await loginSuperAdmin();
  try {
    await createSuperAdminSubscription(superAdmin, uploader.org.orgId, {
      ...e2eSubscriptionBilling,
      type: 'SEAT_BASED',
      noOfSeats: 5,
    });
    const recording = await createRecording(uploader.api, {
      ownerType: 'personal',
      name: `Bauausschuss ${key}`,
    });

    await uploadRecordingAudio(
      uploader.api,
      recording.id,
      {
        name: `bauausschuss-${key}.wav`,
        mimeType: 'audio/wav',
        buffer: createSilentWav(5),
      },
      {
        beforeComplete: () =>
          addUserCost({
            userId: uploader.userId,
            orgId: uploader.org.orgId,
            ...ABOVE_SHORT_WINDOW,
          }),
      },
    );

    await expect
      .poll(
        async () =>
          (await getRecording(uploader.api, recording.id)).summaries[0]
            ?.status,
        { timeout: 90_000 },
      )
      .toBe('ready');
    expect(
      await getRecordingTranscript(uploader.api, recording.id),
    ).not.toHaveLength(0);
    expect(await uploadCodes(uploader.api, `${key}-after`)).toEqual(
      Array(4).fill('FAIR_USE_LIMIT_REACHED'),
    );
  } finally {
    await superAdmin.dispose();
    await uploader.api.dispose();
  }
});

test('a user of an organization with a usage-based subscription uploads to every target with a cost above both windows', async () => {
  const key = randomUUID().slice(0, 8);
  const uploader = await createUploader(`upload-fair-use-usage-${key}`);
  const superAdmin = await loginSuperAdmin();
  try {
    await createSuperAdminSubscription(superAdmin, uploader.org.orgId, {
      ...e2eSubscriptionBilling,
      type: 'USAGE_BASED',
      monthlyCredits: 500,
    });
    await addUserCost({
      userId: uploader.userId,
      orgId: uploader.org.orgId,
      costEur: 30,
      hoursAgo: 1,
    });

    expect(await uploadCodes(uploader.api, key)).toEqual([201, 201, 201, 201]);
  } finally {
    await superAdmin.dispose();
    await uploader.api.dispose();
  }
});
