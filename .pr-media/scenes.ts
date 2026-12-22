import type { PrMediaScene } from './types';

export default [
  {
    name: 'new-chat-skills-moved-hint',
    path: '/chat',
    viewports: ['desktop', 'mobile'],
    waitFor: async ({ page, expect }) => {
      await page.addStyleTag({
        content:
          '*, *::before, *::after { animation: none !important; transition: none !important; }',
      });
      const hint = page.getByText(/Plus-Menü|plus menu/);
      await expect(hint).toBeVisible();
      await expect(page.locator('.new-chat-compose__content')).toHaveCSS(
        'opacity',
        '1',
      );
      return hint;
    },
    demos: [
      {
        name: 'plus-menu-skills',
        action: async ({ page, expect }) => {
          await page.getByRole('button', { name: 'Hinzufügen', exact: true }).click();
          const skills = page.getByTestId('chat-input-skills');
          await expect(skills).toBeVisible();
          await skills.hover();
          await expect(page.getByRole('menu')).toHaveCount(2);
        },
      },
    ],
  },
] satisfies PrMediaScene[];
