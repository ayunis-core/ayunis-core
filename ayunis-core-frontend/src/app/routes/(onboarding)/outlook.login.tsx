import { createFileRoute } from '@tanstack/react-router';
import LoginPage from '@/pages/auth/login';
import { officeAddinAuth } from './-office-addin-auth';

const auth = officeAddinAuth.outlook;

// Opened by the Outlook add-in in an Office dialog. The regular login runs
// unchanged; every success path (password, two-factor, SSO) continues to
// /outlook/handoff, which hands the session over to the add-in. A session the
// dialog already holds is handed over at once, unless the pane asked for the
// form with `prompt=login` (the user wants a different account).
export const Route = createFileRoute('/(onboarding)/outlook/login')({
  validateSearch: auth.loginSearchSchema,
  beforeLoad: ({ context: { queryClient }, search }) =>
    auth.redirectSignedInUser(queryClient, search.prompt),
  component: RouteComponent,
});

function RouteComponent() {
  return <LoginPage redirect={auth.loginRedirect} showRegisterLink={false} />;
}
