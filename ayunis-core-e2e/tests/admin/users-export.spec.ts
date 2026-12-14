import { readFile } from 'node:fs/promises';
import { inviteUser } from '../../src/clients/api/invites.client';
import { requestOrgMembersExport } from '../../src/clients/api/users.client';
import { expireInvites } from '../../src/clients/database.client';
import { createMemberSession } from '../../src/factories/user.factory';
import { test, expect } from '../../src/fixtures/test';

test('an admin exports members and open invitations with their status', async ({
  page,
  api,
  mail,
}) => {
  const key = Date.now();
  const pendingEmail = `e2e-export-pending-${key}@e2e.local`;
  const expiredEmail = `e2e-export-expired-${key}@e2e.local`;
  const { member, api: memberApi } = await createMemberSession(
    api,
    mail,
    `export-${key}`,
  );
  try {
    await inviteUser(api, pendingEmail);
    await inviteUser(api, expiredEmail);
    await expireInvites([expiredEmail]);

    expect((await requestOrgMembersExport(memberApi)).status()).toBe(403);

    await page.goto('/admin-settings/users');
    const download = page.waitForEvent('download');
    await page.getByTestId('users-export').click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('Benutzerliste_Ayunis_Core.csv');

    const csv = (await readFile(await file.path())).toString('utf8');
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    const lines = csv.slice(1).trim().split('\n');
    expect(lines[0]).toBe('"Name";"E-Mail";"Rolle";"Teams";"Status"');
    const rowsOf = (email: string) =>
      lines.filter((line) => line.includes(`"${email}"`));
    expect(rowsOf(member.email)).toEqual([
      `"${member.name}";"${member.email}";"Benutzer";"";"Aktiv"`,
    ]);
    expect(rowsOf(pendingEmail)).toEqual([
      `"";"${pendingEmail}";"Benutzer";"";"Eingeladen"`,
    ]);
    expect(rowsOf(expiredEmail)).toEqual([
      `"";"${expiredEmail}";"Benutzer";"";"Einladung abgelaufen"`,
    ]);
  } finally {
    await memberApi.dispose();
  }
});
