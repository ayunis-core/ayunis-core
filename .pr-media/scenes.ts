import type { Page } from '@playwright/test';
import type { PrMediaContext, PrMediaScene } from './types';

async function ask(page: Page, expect: PrMediaContext['expect'], text: string) {
  const answers = page.getByTestId('assistant-message');
  const before = await answers.count();
  await page.getByTestId('input').fill(text);
  await page.getByTestId('send').click();
  await expect(answers).toHaveCount(before + 1, { timeout: 30_000 });
  await expect(page.getByTestId('message-edit').last()).toBeEnabled();
}

export default [
  {
    name: 'edit-prompt-dialog',
    path: '/chat',
    viewports: ['desktop', 'mobile'],
    waitFor: async ({ page, expect }) => {
      await ask(page, expect, 'Wann tagt der Bauausschuss im Dezember?');
      await page.getByTestId('message-edit').first().click();
      await page
        .getByTestId('message-edit-input')
        .fill('Wann tagt der Hauptausschuss im Dezember?');
      return page.getByTestId('message-edit-submit');
    },
  },
  {
    name: 'edit-prompt-flow',
    path: '/chat',
    viewports: ['desktop'],
    waitFor: async ({ page, expect }) => {
      await ask(page, expect, 'Wann tagt der Bauausschuss im Dezember?');
      await ask(page, expect, 'Und im Januar?');
      return page.getByTestId('message-edit').first();
    },
    demos: [
      {
        name: 'edit-first-prompt',
        action: async ({ page, expect }) => {
          await page.getByTestId('message-edit').first().click();
          await page
            .getByTestId('message-edit-input')
            .fill('Wann tagt der Hauptausschuss im Dezember?');
          await page.getByTestId('message-edit-submit').click();
          await expect(page.getByTestId('message-edit-input')).toHaveCount(0);
          await expect(page.getByTestId('user-message').first()).toContainText(
            'Hauptausschuss',
          );
          await expect(page.getByTestId('assistant-message')).toHaveCount(2);
        },
      },
    ],
  },
] satisfies PrMediaScene[];
