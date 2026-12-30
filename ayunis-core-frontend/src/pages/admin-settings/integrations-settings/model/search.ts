import { z } from 'zod';
import { searchParamString } from '@/shared/lib/search-params';

export const INTEGRATIONS_TABS = [
  'native',
  'mcp',
  'remote-environments',
] as const;

export type IntegrationsTab = (typeof INTEGRATIONS_TABS)[number];

export const integrationsSettingsSearchSchema = z.object({
  tab: z.enum(INTEGRATIONS_TABS).default('native').catch('native'),
  page: z.number().min(1).optional().catch(1),
  // Set after a save or install; the list swaps it for that integration's page.
  integration: searchParamString.optional(),
});
