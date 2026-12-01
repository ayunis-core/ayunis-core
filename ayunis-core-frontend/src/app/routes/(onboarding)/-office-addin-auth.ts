import type { QueryClient } from '@tanstack/react-query';
import { redirect } from '@tanstack/react-router';
import { SessionHandoffRequestDtoClient } from '@ayunis/api-client/schemas';
import z from 'zod';
import { meQueryOptions } from '@/shared/api/me-query-options';

const OFFICE_ADDIN_AUTH_CONFIG = {
  excel: {
    client: SessionHandoffRequestDtoClient.excel,
    handoffPath: '/excel/handoff',
    dialogPath: '/excel/dialog.html',
  },
  outlook: {
    client: SessionHandoffRequestDtoClient.outlook,
    handoffPath: '/outlook/handoff',
    dialogPath: '/outlook/dialog.html',
  },
  word: {
    client: SessionHandoffRequestDtoClient.word,
    handoffPath: '/word/handoff',
    dialogPath: '/word/dialog.html',
  },
} as const;

export type OfficeAddinSurface = keyof typeof OFFICE_ADDIN_AUTH_CONFIG;

function createOfficeAddinAuthContract(surface: OfficeAddinSurface) {
  const config = OFFICE_ADDIN_AUTH_CONFIG[surface];
  const clientSchema = z.literal(config.client);
  return {
    loginSearchSchema: z.object({
      client: clientSchema,
      prompt: z.literal('login').optional(),
    }),
    handoffSearchSchema: z.object({ client: clientSchema }),
    loginRedirect: `${config.handoffPath}?client=${config.client}`,
    async redirectSignedInUser(
      queryClient: QueryClient,
      prompt: 'login' | undefined,
    ): Promise<void> {
      // `prompt=login` deliberately bypasses session handoff so a user can
      // switch the account connected to the Office add-in.
      if (prompt === 'login') return;
      const user = await queryClient
        .query({ ...meQueryOptions(), staleTime: 0 })
        .catch(() => null);
      if (user) {
        throw redirect({
          to: config.handoffPath,
          search: { client: config.client },
        });
      }
    },
    redirectToDialog(): never {
      // The dialog document loads Office.js; keep it out of the SPA bundle.
      throw redirect({
        href: `${config.dialogPath}?client=${config.client}`,
        reloadDocument: true,
      });
    },
  };
}

export const officeAddinAuth = {
  excel: createOfficeAddinAuthContract('excel'),
  outlook: createOfficeAddinAuthContract('outlook'),
  word: createOfficeAddinAuthContract('word'),
} as const;
