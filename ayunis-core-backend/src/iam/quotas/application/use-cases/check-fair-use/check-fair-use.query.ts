import type { LanguageModel } from 'src/domain/models/domain/models/language.model';
import type { InferencePrincipal } from 'src/iam/quotas/application/models/inference-principal.model';

export class CheckFairUseQuery {
  constructor(
    public readonly principal: InferencePrincipal,
    public readonly model: LanguageModel,
  ) {}
}
