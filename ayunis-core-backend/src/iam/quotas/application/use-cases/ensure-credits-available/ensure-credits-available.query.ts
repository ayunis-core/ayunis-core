import type { InferencePrincipal } from 'src/iam/quotas/application/models/inference-principal.model';

export class EnsureCreditsAvailableQuery {
  constructor(public readonly principal: InferencePrincipal) {}
}
