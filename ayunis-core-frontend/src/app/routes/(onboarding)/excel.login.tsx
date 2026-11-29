import { createFileRoute, redirect } from '@tanstack/react-router';
import z from 'zod';
import { SessionHandoffRequestDtoClient } from '@ayunis/api-client/schemas';
import LoginPage from '@/pages/auth/login';
import { meQueryOptions } from '@/shared/api/me-query-options';

const searchSchema = z.object({
  client: z.literal(SessionHandoffRequestDtoClient.excel),
  prompt: z.literal('login').optional(),
});

export const Route = createFileRoute('/(onboarding)/excel/login')({
  validateSearch: searchSchema,
  beforeLoad: async ({ context: { queryClient }, search }) => {
    if (search.prompt === 'login') return;
    const user = await queryClient
      .query({ ...meQueryOptions(), staleTime: 0 })
      .catch(() => null);
    if (user) {
      throw redirect({
        to: '/excel/handoff',
        search: { client: search.client },
      });
    }
  },
  component: RouteComponent,
});

function RouteComponent() {
  const { client } = Route.useSearch();
  return (
    <LoginPage
      redirect={`/excel/handoff?client=${client}`}
      showRegisterLink={false}
    />
  );
}
