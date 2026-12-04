import { randomUUID } from 'node:crypto';
import { request } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { login } from '../src/clients/api/auth.client';
import { generatedApi } from '../src/clients/api/generated-api';
import { createDatabaseClient } from '../src/clients/database.client';
import { config } from '../src/config';
import type { PrMediaContext, PrMediaScene } from './types';

type Kind = 'tokens' | 'audio' | 'pages';
interface Entry {
  category: 'chat' | 'recordings' | 'document_processing' | 'api';
  kind: Kind;
  provider: string;
  model: string;
  credits: number;
}

const DAY_ENTRIES: Entry[] = [
  { category: 'chat', kind: 'tokens', provider: 'mistral', model: 'mistral-large-latest', credits: 42 },
  { category: 'chat', kind: 'tokens', provider: 'azure', model: 'gpt-5.4', credits: 18 },
  { category: 'recordings', kind: 'audio', provider: 'mistral', model: 'voxtral-mini-latest', credits: 25 },
  { category: 'document_processing', kind: 'pages', provider: 'mistral', model: 'mistral-ocr-latest', credits: 12 },
  { category: 'api', kind: 'tokens', provider: 'mistral', model: 'mistral-small-latest', credits: 9 },
];

/** Synthetic ledger entries for the worker org, so the charts are not empty. */
async function seedUsage(orgId: string): Promise<void> {
  const client = createDatabaseClient();
  await client.connect();
  try {
    const existing = await client.query(
      `SELECT 1 FROM usage WHERE "organizationId" = $1 AND category = 'recordings' LIMIT 1`,
      [orgId],
    );
    if (existing.rowCount) return;
    const today = new Date();
    const days = Math.min(today.getUTCDate(), 10);
    for (let offset = 0; offset < days; offset++) {
      const day = new Date(
        Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - offset, 9),
      );
      for (const [index, entry] of DAY_ENTRIES.entries()) {
        const credits = entry.credits * (0.6 + ((offset * 7 + index * 3) % 9) / 10);
        await client.query(
          `INSERT INTO usage (id, "createdAt", "updatedAt", "organizationId", attribution_type, category, provider, model_name, cost, "creditsConsumed", "requestId", consumption_kind, "inputTokens", "outputTokens", "totalTokens", audio_seconds, pages)
           VALUES ($1, $2, $2, $3, 'organization', $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
          [
            randomUUID(),
            day,
            orgId,
            entry.category,
            entry.provider,
            entry.model,
            credits / 100,
            credits,
            randomUUID(),
            entry.kind,
            entry.kind === 'tokens' ? 1200 : null,
            entry.kind === 'tokens' ? 400 : null,
            entry.kind === 'tokens' ? 1600 : null,
            entry.kind === 'audio' ? 900 : null,
            entry.kind === 'pages' ? 14 : null,
          ],
        );
      }
    }
  } finally {
    await client.end();
  }
}

async function ownOrgId(page: Page): Promise<string> {
  const api = await request.newContext({
    baseURL: config.apiURL,
    storageState: await page.context().storageState(),
  });
  try {
    return (await generatedApi.authenticationControllerMe({ api })).orgId;
  } finally {
    await api.dispose();
  }
}

/** Waits until the charts' SVG stops changing, i.e. the bar/area animations ended. */
async function chartsSettled(
  { page, expect }: PrMediaContext,
  container: Locator,
): Promise<void> {
  let previous = '';
  await expect
    .poll(
      async () => {
        const current = await container.evaluate((el) =>
          Array.from(el.querySelectorAll('svg.recharts-surface'))
            .map((svg) => svg.innerHTML)
            .join(''),
        );
        const settled = current.length > 0 && current === previous;
        previous = current;
        return settled;
      },
      { intervals: [400], timeout: 15_000 },
    )
    .toBe(true);
  await page.mouse.move(0, 0);
}

const scenes: PrMediaScene[] = [
  {
    name: 'org-admin-usage-by-category',
    path: '/admin-settings/usage',
    viewports: ['desktop', 'mobile'],
    waitFor: async (context) => {
      await seedUsage(await ownOrgId(context.page));
      // The settings layout scrolls inside the page, so a full-page shot needs a tall viewport.
      await context.page.setViewportSize(
        context.viewport === 'mobile'
          ? { width: 375, height: 2600 }
          : { width: 1280, height: 1900 },
      );
      await context.page.reload();
      const card = context.page.getByTestId('usage-categories');
      await context.expect(card.getByTestId('usage-category-chat')).toBeVisible();
      await chartsSettled(context, card);
      return card;
    },
  },
  {
    name: 'super-admin-org-usage',
    path: '/admin-settings/usage',
    viewports: ['desktop'],
    waitFor: async (context) => {
      const { page, expect } = context;
      const orgId = await ownOrgId(page);
      await seedUsage(orgId);
      const superAdmin = await request.newContext({ baseURL: config.apiURL });
      await login(superAdmin, 'admin@demo.local', 'admin');
      const { cookies } = await superAdmin.storageState();
      await superAdmin.dispose();
      await page.context().clearCookies();
      await page.context().addCookies(cookies);
      await page.setViewportSize({ width: 1280, height: 2900 });
      await page.goto(`/super-admin-settings/orgs/${orgId}`);
      await page.getByTestId('super-admin-org-usage-tab').click();
      const breakdowns = page.getByTestId('usage-model-breakdowns');
      await expect(breakdowns).toBeVisible();
      await expect(page.getByTestId('usage-category-chat')).toBeVisible();
      await chartsSettled(context, page.locator('body'));
      return breakdowns;
    },
  },
];

export default scenes;
