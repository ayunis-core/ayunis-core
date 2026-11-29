import { createFileRoute } from '@tanstack/react-router';
import { officeAddinAuth } from './-office-addin-auth';

const auth = officeAddinAuth.outlook;

export const Route = createFileRoute('/(onboarding)/outlook/handoff')({
  validateSearch: auth.handoffSearchSchema,
  beforeLoad: () => auth.redirectToDialog(),
});
