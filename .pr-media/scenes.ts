import type { PrMediaScene } from './types';

// The knowledge base's synced-location list is answered with a website
// paused for used-up credits; the rest of the page is real.
export default [
  {
    name: 'synced-location-paused-for-credits',
    path: '/knowledge-bases',
    viewports: ['desktop', 'mobile'],
    waitFor: async ({ page }) => {
      const created = await page.request.post('/api/knowledge-bases', {
        data: { ownerType: 'personal', name: 'Abfall Musterstadt' },
      });
      const { id } = (await created.json()) as { id: string };
      const now = Date.now();
      await page.route(`**/api/knowledge-bases/${id}/synced-locations`, (route) =>
        route.fulfill({
          json: {
            availableProducts: [],
            data: [
              {
                id: '5d0c3c1e-8f0b-4a8e-9d1f-2b7a6c4e9f10',
                provider: 'web',
                product: null,
                location: 'https://www.musterstadt.de/abfall',
                state: 'active',
                lastSyncedAt: new Date(now - 60_000).toISOString(),
                syncingSince: new Date(now - 60_000).toISOString(),
                pausedUntil: new Date(now + 12 * 60_000).toISOString(),
                pauseReason: 'credits',
                nextSyncAt: new Date(now + 24 * 3_600_000).toISOString(),
                documentCount: 4,
                failedCount: 0,
                notSyncedLimitReachedCount: 0,
                skippedCount: 0,
                skippedFiles: [],
              },
            ],
          },
        }),
      );
      await page.goto(`/knowledge-bases/${id}`);
      const location = page.getByTestId(
        'synced-location-5d0c3c1e-8f0b-4a8e-9d1f-2b7a6c4e9f10',
      );
      await location.scrollIntoViewIfNeeded();
      return location;
    },
  },
] satisfies PrMediaScene[];
