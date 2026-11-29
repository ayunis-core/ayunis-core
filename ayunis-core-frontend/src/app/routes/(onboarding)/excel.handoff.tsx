import { createFileRoute } from '@tanstack/react-router';
import { officeAddinAuth } from './-office-addin-auth';

const auth = officeAddinAuth.excel;

export const Route = createFileRoute('/(onboarding)/excel/handoff')({
  validateSearch: auth.handoffSearchSchema,
  beforeLoad: () => auth.redirectToDialog(),
});
