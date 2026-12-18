import { createFileRoute } from '@tanstack/react-router';
import { officeAddinAuth } from './-office-addin-auth';

const auth = officeAddinAuth.word;

export const Route = createFileRoute('/(onboarding)/word/handoff')({
  validateSearch: auth.handoffSearchSchema,
  beforeLoad: () => auth.redirectToDialog(),
});
