import { createFileRoute, redirect } from '@tanstack/react-router';
import z from 'zod';
import { SessionHandoffRequestDtoClient } from '@ayunis/api-client/schemas';

const searchSchema = z.object({
  client: z.literal(SessionHandoffRequestDtoClient.excel),
});

export const Route = createFileRoute('/(onboarding)/excel/handoff')({
  validateSearch: searchSchema,
  beforeLoad: ({ search }) => {
    throw redirect({
      href: `/excel/dialog.html?client=${search.client}`,
      reloadDocument: true,
    });
  },
});
