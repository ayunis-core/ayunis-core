import type { PrMediaScene } from './types';

export default [
  {
    name: 'new-chat-skills-moved-hint',
    path: '/chat',
    viewports: ['desktop', 'mobile'],
    waitFor: async ({ page, expect }) => {
      const hint = page.getByText(/Plus-Menü|plus menu/);
      await expect(hint).toBeVisible();
      await expect(page.locator('.new-chat-compose__content')).toHaveCSS(
        'opacity',
        '1',
      );
      return hint;
    },
  },
] satisfies PrMediaScene[];
