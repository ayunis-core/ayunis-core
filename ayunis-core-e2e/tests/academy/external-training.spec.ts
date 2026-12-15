import { request as apiRequest } from "@playwright/test";
import type { APIRequestContext } from "@playwright/test";
import { config } from "../../src/config";
import { test, expect } from "../../src/fixtures/test";
import { login } from "../../src/clients/api/auth.client";
import {
  enableAcademyForOrg,
  getAcademyAccessStatus,
  getAcademyProgress,
  stopRequiringAcademyCompletion,
} from "../../src/clients/api/academy.client";
import {
  findOrgCertificateByEmail,
  getExternalTraining,
  requestCertificateOverviewExport,
  requestChatStart,
  requestExternalTraining,
  requestMemberCertificate,
  requestRemoveExternalTraining,
  requestSetExternalTraining,
  requireAnnualAcademyCompletion,
} from "../../src/clients/api/academy-access.client";
import { getEffectiveDefaultModel } from "../../src/clients/api/models.client";
import { createUser } from "../../src/factories/user.factory";

const OTHER_ORG_ADMIN = { email: "admin@usage.local", password: "admin" };

const DAY_MS = 24 * 60 * 60 * 1000;
const dayFromToday = (days: number) =>
  new Date(Date.now() + days * DAY_MS).toISOString().slice(0, 10);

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

async function defaultModelId(api: APIRequestContext): Promise<string> {
  const defaultModel = await getEffectiveDefaultModel(api);
  if (!defaultModel) throw new Error("The worker org has no default model");
  return defaultModel.id;
}

async function expectChatBlocked(
  memberApi: APIRequestContext,
  modelId: string,
): Promise<void> {
  const blocked = await requestChatStart(memberApi, modelId);
  expect(blocked.status()).toBe(403);
  expect(((await blocked.json()) as { code: string }).code).toBe(
    "ACADEMY_CERTIFICATE_REQUIRED",
  );
  expect((await getAcademyAccessStatus(memberApi)).allowed).toBe(false);
}

async function expectChatAllowed(
  memberApi: APIRequestContext,
  modelId: string,
): Promise<void> {
  expect((await requestChatStart(memberApi, modelId)).status()).toBe(201);
  expect((await getAcademyAccessStatus(memberApi)).allowed).toBe(true);
}

test("an org admin records an external training that unlocks a member's chat", async ({
  page,
  api,
  mail,
  org,
}) => {
  await enableAcademyForOrg(org.orgId);
  const member = await createUser(api, mail, `training-${Date.now()}`);
  const modelId = await defaultModelId(api);
  await requireAnnualAcademyCompletion(api);

  const memberApi = await apiRequest.newContext({ baseURL: config.apiURL });
  const otherOrgAdminApi = await apiRequest.newContext({
    baseURL: config.apiURL,
  });
  try {
    await login(memberApi, member.email, member.password);
    await login(
      otherOrgAdminApi,
      OTHER_ORG_ADMIN.email,
      OTHER_ORG_ADMIN.password,
    );
    const recordedDay = dayFromToday(-30);
    const recordedOn = async () =>
      (await getExternalTraining(api, member.id)).completedOn;
    const { chapters } = await getExternalTraining(api, member.id);
    expect(chapters.length).toBeGreaterThan(0);

    await expectChatBlocked(memberApi, modelId);

    // Neither an admin of another org nor a member of this one reaches the
    // training, and neither records or removes it.
    for (const [outsiderApi, status] of [
      [otherOrgAdminApi, 404],
      [memberApi, 403],
    ] as const) {
      expect(
        (await requestExternalTraining(outsiderApi, member.id)).status(),
      ).toBe(status);
      expect(
        (
          await requestSetExternalTraining(outsiderApi, member.id, {
            completedOn: recordedDay,
          })
        ).status(),
      ).toBe(status);
      expect(
        (await requestRemoveExternalTraining(outsiderApi, member.id)).status(),
      ).toBe(status);
    }
    for (const malformed of [
      { completedOn: "2026-02-30" },
      { completedOn: null },
      {},
    ]) {
      const response = await requestSetExternalTraining(
        api,
        member.id,
        malformed,
      );
      expect(response.status()).toBe(400);
      expect(await response.json()).toMatchObject({ code: "VALIDATION_ERROR" });
    }
    // The backend rejects a day in the future or older than 12 months.
    for (const [rejectedDay, code] of [
      [dayFromToday(2), "EXTERNAL_TRAINING_DATE_IN_FUTURE"],
      [dayFromToday(-400), "EXTERNAL_TRAINING_DATE_OUTSIDE_VALIDITY"],
    ] as const) {
      const rejected = await requestSetExternalTraining(api, member.id, {
        completedOn: rejectedDay,
      });
      expect(rejected.status()).toBe(400);
      expect(await rejected.json()).toMatchObject({ code });
    }
    expect(await recordedOn()).toBeNull();
    await expectChatBlocked(memberApi, modelId);

    await page.goto(`/admin-settings/academy?search=${member.email}`);
    const rowMenu = page.getByTestId(`academy-row-actions-${member.id}`);
    const rowAction = (action: "download" | "add" | "edit" | "remove") =>
      page.getByTestId(`academy-row-${action}-${member.id}`);
    await rowMenu.click();
    await expect(rowAction("edit")).toHaveCount(0);
    await expect(rowAction("remove")).toHaveCount(0);
    await expect(rowAction("download")).toHaveCount(0);
    await rowAction("add").click();
    const dateField = page.getByTestId("academy-external-training-date");
    const dateError = page.getByTestId("academy-external-training-error");
    const save = page.getByTestId("academy-external-training-save");

    // A missing date shows on the field and records nothing.
    await save.click();
    await expect(dateError).toBeVisible();
    expect(await recordedOn()).toBeNull();
    await expectChatBlocked(memberApi, modelId);

    // The calendar offers no day after today; picking a day clears the error.
    const calendarDay = (day: string) =>
      page.locator(`td[data-day="${day}"] button`);
    await dateField.click();
    await expect(calendarDay(dayFromToday(0))).toBeEnabled();
    // Tomorrow is either greyed out or in a month the calendar does not reach.
    await expect(
      page.locator(`td[data-day="${dayFromToday(1)}"] button:enabled`),
    ).toHaveCount(0);
    await expect(page.getByLabel("Go to the Next Month")).toBeDisabled();
    while ((await calendarDay(recordedDay).count()) === 0) {
      await page.getByLabel("Go to the Previous Month").click();
    }
    await calendarDay(recordedDay).click();
    await expect(dateField).toHaveAttribute("data-day", recordedDay);
    await expect(dateError).toHaveCount(0);

    await save.click();
    await expect(
      page.getByTestId("academy-external-training-dialog"),
    ).toHaveCount(0);
    await expect(
      page.getByTestId(`academy-overview-external-${member.id}`),
    ).toBeVisible();
    expect(await recordedOn()).toBe(recordedDay);

    await expectChatAllowed(memberApi, modelId);
    expect(await findOrgCertificateByEmail(api, member.email)).toMatchObject({
      isExternal: true,
      status: "valid",
      academyCompletedAt: null,
      externalTrainingCompletedOn: recordedDay,
    });
    // We confirm participation only in the Academy itself.
    expect((await requestMemberCertificate(api, member.id)).status()).toBe(
      404,
    );
    // The member's own status follows the training the chat gate follows.
    expect(await getAcademyProgress(memberApi)).toMatchObject({
      academyCompletedAt: null,
      trainingCompletedAt: `${recordedDay}T00:00:00.000Z`,
      trainingIsExternal: true,
    });

    // The dialog shows the recorded day again as the same calendar day.
    await rowMenu.click();
    await expect(rowAction("remove")).toBeVisible();
    await expect(rowAction("add")).toHaveCount(0);
    await expect(rowAction("download")).toHaveCount(0);
    await rowAction("edit").click();
    await expect(dateField).toHaveAttribute("data-day", recordedDay);
    // Every chapter is listed; none carries a state, because the training
    // says nothing about a chapter and the member confirmed none.
    for (const { chapterId, title } of chapters) {
      await expect(
        page.getByTestId(`academy-external-training-chapter-${chapterId}`),
      ).toHaveText(title);
    }

    const csv = await (
      await requestCertificateOverviewExport(api, { search: member.email })
    ).text();
    const [header, row] = csv.trim().split("\n");
    expect(header.endsWith('"Herkunft"')).toBe(true);
    expect(row).toContain(`"${member.email}"`);
    expect(row.endsWith('"Extern"')).toBe(true);

    // Removing the training asks first, then blocks the member again.
    await page.keyboard.press("Escape");
    await expect(
      page.getByTestId("academy-external-training-dialog"),
    ).toHaveCount(0);
    await rowMenu.click();
    await rowAction("remove").click();
    await page.getByTestId("confirmation-cancel").click();
    expect(await recordedOn()).toBe(recordedDay);
    await rowMenu.click();
    await rowAction("remove").click();
    await page.getByTestId("confirmation-confirm").click();
    await expect(
      page.getByTestId(`academy-overview-external-${member.id}`),
    ).toHaveCount(0);
    expect(await recordedOn()).toBeNull();
    await expectChatBlocked(memberApi, modelId);

    // Recording again after a removal starts from the new day only, and the
    // later of two writes wins.
    for (const completedOn of [dayFromToday(-20), dayFromToday(-10)]) {
      expect(
        (
          await requestSetExternalTraining(api, member.id, { completedOn })
        ).status(),
      ).toBe(204);
    }
    expect(await recordedOn()).toBe(dayFromToday(-10));
    await expectChatAllowed(memberApi, modelId);

    // Removing is safe to repeat.
    for (let attempt = 0; attempt < 2; attempt += 1) {
      expect(
        (await requestRemoveExternalTraining(api, member.id)).status(),
      ).toBe(204);
    }
    await expectChatBlocked(memberApi, modelId);
  } finally {
    await memberApi.dispose();
    await otherOrgAdminApi.dispose();
  }
});

test("the export marks a completion earned in the Academy", async () => {
  const seededApi = await apiRequest.newContext({ baseURL: config.apiURL });
  try {
    await login(seededApi, OTHER_ORG_ADMIN.email, OTHER_ORG_ADMIN.password);
    const csv = await (
      await requestCertificateOverviewExport(seededApi, {
        search: "anna@usage.local",
      })
    ).text();
    expect(csv.trim().split("\n")[1].endsWith('"Academy"')).toBe(true);
  } finally {
    await seededApi.dispose();
  }
});
