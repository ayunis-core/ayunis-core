import type { PrMediaScene } from './types';

export default [
  {
    name: 'new-chat-skills-moved-hint',
    path: '/chat',
    viewports: ['desktop', 'mobile'],
    waitFor: async ({ page }) => page.getByText(/Plus-Menü|plus menu/),
  },
] satisfies PrMediaScene[];
