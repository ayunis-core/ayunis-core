import { request as apiRequest } from "@playwright/test";
import { config } from "../../src/config";
import { test, expect } from "../../src/fixtures/test";
import { createMemberSession } from "../../src/factories/user.factory";
import { getEffectiveDefaultModel } from "../../src/clients/api/models.client";
import {
  enableAcademyForOrg,
  getAcademyAccessStatus,
  getAcademyProgress,
  requireAcademyCompletion,
  stopRequiringAcademyCompletion,
} from "../../src/clients/api/academy.client";
import {
  findOrgCertificateByEmail,
  requestChatStart,
  requestMemberCertificate,
} from "../../src/clients/api/academy-access.client";
import {
  backfillAcademyForTestOrg,
  setLegacyAcademyAccountCreatedAt,
} from "../../src/clients/academy-backfill-database.client";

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

test("backfills legacy Academy access while future users remain blocked", async ({
  api,
  browser,
  mail,
  org,
}) => {
  const legacy = await createMemberSession(api, mail, `legacy-${Date.now()}`);
  const future = await createMemberSession(api, mail, `future-${Date.now()}`);
  try {
    await setLegacyAcademyAccountCreatedAt(org.orgId, legacy.member.id);
    const modelId = (await getEffectiveDefaultModel(api))?.id ?? "";
    expect(modelId).not.toBe("");
    await enableAcademyForOrg(org.orgId);
    await requireAcademyCompletion(api);

    for (const principal of [legacy.api, future.api]) {
      expect((await getAcademyAccessStatus(principal)).allowed).toBe(false);
      expect((await requestChatStart(principal, modelId)).status()).toBe(403);
    }

    expect(await backfillAcademyForTestOrg(org.orgId)).toBe(1);

    const legacyStatus = await getAcademyAccessStatus(legacy.api);
    expect(legacyStatus).toMatchObject({
      allowed: true,
      mode: "required_once",
      expiresAt: null,
    });
    expect(
      new Date(legacyStatus.completedAt ?? "").toLocaleDateString("en-CA", {
        timeZone: "Europe/Berlin",
      }),
    ).toBe("2026-10-07");
    expect((await requestChatStart(legacy.api, modelId)).status()).toBe(201);
    expect((await getAcademyAccessStatus(future.api)).allowed).toBe(false);
    expect((await requestChatStart(future.api, modelId)).status()).toBe(403);

    // The backfill writes no chapter confirmations; the completion alone
    // must carry progress, the certificate and the admin overview.
    const legacyProgress = await getAcademyProgress(legacy.api);
    expect(legacyProgress.chapters).toEqual([]);
    expect(legacyProgress.academyCompletedAt).toBe(legacyStatus.completedAt);
    const certificateUrl = `${config.apiURL}/api/academy/certificate`;
    const certificate = await legacy.api.get(certificateUrl);
    expect(certificate.status()).toBe(200);
    expect(certificate.headers()["content-type"]).toContain("application/pdf");
    expect((await certificate.body()).subarray(0, 5).toString()).toBe("%PDF-");
    expect((await future.api.get(certificateUrl)).status()).toBe(404);
    expect(
      (await requestMemberCertificate(api, legacy.member.id)).status(),
    ).toBe(200);
    expect(
      (await requestMemberCertificate(api, future.member.id)).status(),
    ).toBe(404);
    expect(
      await findOrgCertificateByEmail(api, legacy.member.email),
    ).toMatchObject({
      status: "valid",
      academyCompletedAt: legacyStatus.completedAt,
    });
    expect(
      await findOrgCertificateByEmail(api, future.member.email),
    ).toMatchObject({ status: "not_passed", academyCompletedAt: null });

    for (const [principal, allowed] of [
      [legacy.api, true],
      [future.api, false],
    ] as const) {
      const context = await browser.newContext({
        storageState: await principal.storageState(),
      });
      try {
        const page = await context.newPage();
        await page.goto(`${config.baseURL}/chat`);
        await page.getByTestId("input").fill("Academy backfill access check");
        await expect(page.getByTestId("send")).toBeEnabled({
          enabled: allowed,
        });
        await page.goto(`${config.baseURL}/academy`);
        await expect(page.getByTestId("academy-completed")).toHaveCount(
          allowed ? 1 : 0,
        );
      } finally {
        await context.close();
      }
    }

    expect(await backfillAcademyForTestOrg(org.orgId)).toBe(0);
  } finally {
    await legacy.api.dispose();
    await future.api.dispose();
  }
});
