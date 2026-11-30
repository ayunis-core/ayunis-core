import { createFileRoute } from '@tanstack/react-router';
import LoginPage from '@/pages/auth/login';
import { officeAddinAuth } from './-office-addin-auth';

const auth = officeAddinAuth.excel;

export const Route = createFileRoute('/(onboarding)/excel/login')({
  validateSearch: auth.loginSearchSchema,
  beforeLoad: ({ context: { queryClient }, search }) =>
    auth.redirectSignedInUser(queryClient, search.prompt),
  component: RouteComponent,
});

function RouteComponent() {
  return <LoginPage redirect={auth.loginRedirect} showRegisterLink={false} />;
}
