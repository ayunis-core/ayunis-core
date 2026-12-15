import { request as apiRequest } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';
import { config } from '../../src/config';
import { test, expect } from '../../src/fixtures/test';
import { login } from '../../src/clients/api/auth.client';
import {
  enableAcademyForOrg,
  getAcademyAccessStatus,
  stopRequiringAcademyCompletion,
} from '../../src/clients/api/academy.client';
import {
  findOrgCertificateByEmail,
  getExternalTraining,
  requestImportExternalTraining,
  requireAnnualAcademyCompletion,
} from '../../src/clients/api/academy-access.client';
import { createUser } from '../../src/factories/user.factory';

const OTHER_ORG_ADMIN = { email: 'admin@usage.local', password: 'admin' };
const OTHER_ORG_MEMBER = 'anna@usage.local';

const dayFromToday = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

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

const isAllowed = async (memberApi: APIRequestContext) =>
  (await getAcademyAccessStatus(memberApi)).allowed;

test("an org admin imports external trainings from a CSV file for the org's own members only", async ({
  page,
  api,
  mail,
  org,
}) => {
  await enableAcademyForOrg(org.orgId);
  const stamp = Date.now();
  const covered = await createUser(api, mail, `import-a-${stamp}`);
  const rejected = await createUser(api, mail, `import-b-${stamp}`);
  await requireAnnualAcademyCompletion(api);
  const recordedDay = dayFromToday(-30);

  const coveredApi = await apiRequest.newContext({ baseURL: config.apiURL });
  const rejectedApi = await apiRequest.newContext({ baseURL: config.apiURL });
  const otherOrgAdminApi = await apiRequest.newContext({
    baseURL: config.apiURL,
  });
  try {
    await login(coveredApi, covered.email, covered.password);
    await login(rejectedApi, rejected.email, rejected.password);
    await login(
      otherOrgAdminApi,
      OTHER_ORG_ADMIN.email,
      OTHER_ORG_ADMIN.password,
    );
    const otherOrgBefore = await findOrgCertificateByEmail(
      otherOrgAdminApi,
      OTHER_ORG_MEMBER,
    );
    expect(await isAllowed(coveredApi)).toBe(false);
    expect(await isAllowed(rejectedApi)).toBe(false);

    // A member cannot import, and an admin of another org cannot reach this
    // org's member: the row reads as an unknown email and changes nothing.
    const rows = [{ email: covered.email, completedOn: recordedDay }];
    expect((await requestImportExternalTraining(coveredApi, rows)).status()).toBe(
      403,
    );
    const fromOtherOrg = await requestImportExternalTraining(
      otherOrgAdminApi,
      rows,
    );
    expect(fromOtherOrg.status()).toBe(200);
    expect(await fromOtherOrg.json()).toEqual({
      results: [{ email: covered.email, outcome: 'not_found' }],
    });
    expect(await isAllowed(coveredApi)).toBe(false);

    await page.goto(`/admin-settings/academy?search=${covered.email}`);
    await expect(page.getByTestId('academy-training-import')).toBeVisible();
    await page.getByTestId('academy-training-import-file').setInputFiles({
      name: 'trainings.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(
        [
          'Name;email;completed_on',
          `A;${covered.email.toUpperCase()};${recordedDay}`,
          `B;${rejected.email};${dayFromToday(2)}`,
          `C;${OTHER_ORG_MEMBER};${recordedDay}`,
          `D;${covered.email};${dayFromToday(-10)}`,
          `E;${rejected.email};30.02.2026`,
        ].join('\n'),
      ),
    });

    const result = page.getByTestId('academy-training-import-result');
    await expect(result).toBeVisible();
    await expect(page.getByTestId('academy-training-import-skipped')).toHaveCount(
      4,
    );
    await page.keyboard.press('Escape');
    await expect(result).toHaveCount(0);
    await expect(
      page.getByTestId(`academy-overview-external-${covered.id}`),
    ).toBeVisible();

    // Only the first row for the covered member counted.
    expect(await isAllowed(coveredApi)).toBe(true);
    expect((await getExternalTraining(api, covered.id)).completedOn).toBe(
      recordedDay,
    );
    expect(
      (await findOrgCertificateByEmail(api, covered.email)).isExternal,
    ).toBe(true);

    // A rejected row leaves its member as they were.
    expect(await isAllowed(rejectedApi)).toBe(false);
    expect(
      (await getExternalTraining(api, rejected.id)).completedOn,
    ).toBeNull();

    // The row naming a member of another org did not touch that member.
    expect(
      await findOrgCertificateByEmail(otherOrgAdminApi, OTHER_ORG_MEMBER),
    ).toEqual(otherOrgBefore);

    // The same file again changes nothing.
    const again = await requestImportExternalTraining(api, rows);
    expect(await again.json()).toEqual({
      results: [{ email: covered.email, outcome: 'unchanged' }],
    });

    // A request without rows is refused as a whole.
    expect((await requestImportExternalTraining(api, [])).status()).toBe(400);
  } finally {
    await coveredApi.dispose();
    await rejectedApi.dispose();
    await otherOrgAdminApi.dispose();
  }
});
