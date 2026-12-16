import type { PrMediaContext, PrMediaScene } from './types';
import { loginAsSeededSuperAdmin } from '../src/flows/super-admin.flow';

async function openAsSuperAdmin({ page }: PrMediaContext) {
  await page.context().clearCookies();
  await loginAsSeededSuperAdmin(page, '/super-admin-settings/platform-config');
  const section = page.getByTestId('fair-use-windows-section');
  await section.scrollIntoViewIfNeeded();
  await page
    .getByTestId('fair-use-window-short-length')
    .waitFor({ state: 'visible' });
  return section;
}

export default [
  {
    name: 'fair-use-windows',
    path: '/chat',
    viewports: ['desktop'],
    waitFor: openAsSuperAdmin,
    demos: [
      {
        name: 'invalid-then-save',
        action: async ({ page, expect }) => {
          const section = page.getByTestId('fair-use-windows-section');
          await section.getByTestId('fair-use-window-short-amountEur').fill('0');
          await section.getByTestId('fair-use-window-long-length').fill('abc');
          await section.getByRole('button', { name: /Speichern|Save/ }).click();
          await expect(
            section.getByTestId('fair-use-window-short-amountEur'),
          ).toHaveAttribute('aria-invalid', 'true');
          await section.getByTestId('fair-use-window-short-amountEur').fill('9.5');
          await section.getByTestId('fair-use-window-long-length').fill('7');
          await section.getByRole('button', { name: /Speichern|Save/ }).click();
          await expect(
            section.getByRole('button', { name: /Speichern|Save/ }),
          ).toBeHidden();
        },
      },
    ],
  },
] satisfies PrMediaScene[];
