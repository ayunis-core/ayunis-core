import { request as apiRequest } from '@playwright/test';
import type { Page } from '@playwright/test';
import { config } from '../../src/config';
import { test, expect } from '../../src/fixtures/test';
import {
  confirmAcademyChapter,
  enableAcademyForOrg,
  getAcademyAccessStatus,
  getAcademyChapters,
  getAcademyChapterWithModules,
  getAcademyProgress,
  requireAcademyCompletion,
  setAcademyMinimumModuleSeconds,
  stopRequiringAcademyCompletion,
} from '../../src/clients/api/academy.client';
import {
  findOrgCertificateByEmail,
  requestMemberCertificate,
  requestRemoveExternalTraining,
  requestSetExternalTraining,
} from '../../src/clients/api/academy-access.client';
import { login } from '../../src/clients/api/auth.client';
import { createUser } from '../../src/factories/user.factory';

// The minimum time per video page is one platform-wide setting; running these
// serially keeps each test's value from leaking into the other. The blocked
// path runs first: a chapter confirmed minutes ago is replayed rather than
// re-checked, so it must not follow the journey that confirms every chapter.
test.describe.configure({ mode: 'serial' });

// The worker org outlives this file; leaving chat gated behind the Academy
// would block members that later specs create in the same org.
test.afterAll(async ({ org }) => {
  const api = await apiRequest.newContext({
    baseURL: config.apiURL,
    storageState: org.storageState,
  });
  try {
    await stopRequiringAcademyCompletion(api);
  } finally {
    await api.dispose();
  }
});

test('blocks confirmation until every video page was open for the minimum time', async ({
  page,
  api,
  org,
}) => {
  await enableAcademyForOrg(org.orgId);
  await setAcademyMinimumModuleSeconds(1);

  const chapter = await getAcademyChapterWithModules(api);

  // Opening the confirmation page early lands on the first missing video; the
  // server must refuse too.
  await page.goto(`/academy/${chapter.id}/complete`);
  await expect(page).toHaveURL(
    new RegExp(`/academy/${chapter.id}\\?module=0$`),
  );
  await expect(page.getByTestId('academy-confirmation-page')).toHaveCount(0);
  await expect(page.getByTestId('academy-chapter-complete-action')).toHaveCount(
    0,
  );
  await expect(confirmAcademyChapter(api, chapter.id)).rejects.toThrow(
    /HTTP 409/,
  );

  // The server measures real elapsed time between heartbeats, so the minimum
  // has to pass on each module page; leaving via in-app navigation sends the
  // closing heartbeat that credits it.
  const [firstModule, ...laterModules] = chapter.courseModules;
  await stayOnModulePage(page, firstModule.id, () =>
    page.goto(`/academy/${chapter.id}?module=0`),
  );
  for (const courseModule of laterModules) {
    await stayOnModulePage(page, courseModule.id, () =>
      page.getByTestId('academy-module-next').click(),
    );
  }
  for (let index = chapter.courseModules.length - 1; index >= 0; index--) {
    await page.getByTestId('academy-module-previous').click();
    await expect(page).toHaveURL(
      index === 0 ? /\/academy$/ : new RegExp(`module=${index - 1}$`),
    );
  }

  await page.getByTestId(`academy-chapter-complete-${chapter.id}`).click();
  const watchedVideos = page.getByTestId('academy-confirmation-watched');
  const submit = page.getByTestId('academy-confirmation-submit');
  await watchedVideos.check();
  await expect(submit).toBeEnabled();

  await submit.click();
  await expect(page).toHaveURL(/\/academy$/);
  await expect(
    page.getByTestId(`academy-chapter-confirmed-${chapter.id}`),
  ).toBeVisible();
});

test('confirms every academy chapter and unlocks gated chat', async ({
  page,
  api,
  org,
}) => {
  await enableAcademyForOrg(org.orgId);
  await setAcademyMinimumModuleSeconds(0);
  await requireAcademyCompletion(api);

  const chapters = await getAcademyChapters(api);
  expect(chapters.length).toBeGreaterThan(0);
  expect((await getAcademyAccessStatus(api)).allowed).toBe(false);

  await page.goto('/chat');
  await page.getByTestId('input').fill('Blocked before Academy completion');
  await expect(page.getByTestId('send')).toBeDisabled();

  const { chapters: chapterProgress } = await getAcademyProgress(api);
  const openChapters = chapters.filter(
    (chapter) =>
      !chapterProgress.some(
        ({ chapterId, confirmed }) => chapterId === chapter.id && confirmed,
      ),
  );
  for (const chapter of openChapters) {
    const lastModuleIndex = Math.max(chapter.courseModules.length - 1, 0);
    await page.goto(`/academy/${chapter.id}?module=${lastModuleIndex}`);
    await expect(page.getByTestId('academy-confirmation-page')).toHaveCount(0);

    await page.getByTestId('academy-chapter-complete-action').click();
    await expect(page).toHaveURL(
      new RegExp(`/academy/${chapter.id}/complete$`),
    );
    await expect(page.getByTestId('academy-confirmation-page')).toBeVisible();

    const watchedVideos = page.getByTestId('academy-confirmation-watched');
    const submit = page.getByTestId('academy-confirmation-submit');
    await expect(watchedVideos).not.toBeChecked();
    await expect(submit).toBeDisabled();

    await watchedVideos.check();
    await expect(submit).toBeEnabled();
    await submit.click();

    await expect(page).toHaveURL(/\/academy$/);
    await expect(
      page.getByTestId(`academy-chapter-confirmed-${chapter.id}`),
    ).toBeVisible();

    await page.reload();
    await expect(
      page.getByTestId(`academy-chapter-confirmed-${chapter.id}`),
    ).toBeVisible();
  }

  await expect(page.getByTestId('academy-completed')).toBeVisible();
  const progress = await getAcademyProgress(api);
  expect(progress.chapters.every(({ confirmed }) => confirmed)).toBe(true);
  expect(progress.academyCompletedAt).not.toBeNull();
  expect((await getAcademyAccessStatus(api)).allowed).toBe(true);

  await page.goto('/chat');
  await page.getByTestId('input').fill('Available after Academy completion');
  await expect(page.getByTestId('send')).toBeEnabled();
});

test('a member admitted on an external training can still complete the Academy, and keeps that completion when the training is removed', async ({
  browser,
  api,
  mail,
  org,
}) => {
  await enableAcademyForOrg(org.orgId);
  await setAcademyMinimumModuleSeconds(0);
  await requireAcademyCompletion(api);
  const member = await createUser(api, mail, `redo-${Date.now()}`);
  const recordedDay = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  const externalInOverview = async () =>
    (await findOrgCertificateByEmail(api, member.email)).isExternal;

  const memberApi = await apiRequest.newContext({ baseURL: config.apiURL });
  try {
    await login(memberApi, member.email, member.password);
    expect((await getAcademyAccessStatus(memberApi)).allowed).toBe(false);
    expect(
      (
        await requestSetExternalTraining(api, member.id, {
          completedOn: recordedDay,
        })
      ).status(),
    ).toBe(204);
    expect((await getAcademyAccessStatus(memberApi)).allowed).toBe(true);
    const chapters = await getAcademyChapters(memberApi);

    const memberContext = await browser.newContext({
      storageState: await memberApi.storageState(),
      baseURL: config.baseURL,
    });
    const memberPage = await memberContext.newPage();
    const notice = memberPage.getByTestId('academy-external-training');
    const completed = memberPage.getByTestId('academy-completed');

    // Admitted externally: one notice, no chapter marked as done, the Academy
    // open, and no participation confirmation from us.
    await memberPage.goto('/academy');
    await expect(notice).toBeVisible();
    for (const { id } of chapters) {
      await expect(
        memberPage.getByTestId(`academy-chapter-${id}`),
      ).toBeVisible();
      await expect(
        memberPage.getByTestId(`academy-chapter-confirmed-${id}`),
      ).toHaveCount(0);
    }
    await expect(completed).toHaveCount(0);
    expect((await requestMemberCertificate(api, member.id)).status()).toBe(
      404,
    );

    // The overview follows the training until the member's own completion,
    // which is newer, exists.
    for (const [index, { id }] of chapters.entries()) {
      await confirmAcademyChapter(memberApi, id);
      expect(await externalInOverview()).toBe(index < chapters.length - 1);
    }

    await memberPage.reload();
    for (const { id } of chapters) {
      await expect(
        memberPage.getByTestId(`academy-chapter-confirmed-${id}`),
      ).toBeVisible();
    }
    await expect(notice).toBeVisible();
    await expect(completed).toBeVisible();
    expect((await requestMemberCertificate(api, member.id)).status()).toBe(
      200,
    );

    // Removing the training leaves the completion the member earned.
    expect(
      (await requestRemoveExternalTraining(api, member.id)).status(),
    ).toBe(204);
    expect(await findOrgCertificateByEmail(api, member.email)).toMatchObject({
      isExternal: false,
      status: 'valid',
      externalTrainingCompletedOn: null,
    });
    expect((await getAcademyAccessStatus(memberApi)).allowed).toBe(true);
    expect((await requestMemberCertificate(api, member.id)).status()).toBe(
      200,
    );
    await memberPage.reload();
    await expect(notice).toHaveCount(0);
    await expect(completed).toBeVisible();
    await memberContext.close();
  } finally {
    await memberApi.dispose();
  }
});

async function stayOnModulePage(
  page: Page,
  courseModuleId: string,
  open: () => Promise<unknown>,
): Promise<void> {
  const sessionStarted = page.waitForResponse((response) =>
    response.url().endsWith(`/course-modules/${courseModuleId}/heartbeat`),
  );
  await open();
  await sessionStarted;
  const visibleSince = Date.now();
  await expect
    .poll(() => Date.now() - visibleSince, { intervals: [250] })
    .toBeGreaterThan(1_100);
}
