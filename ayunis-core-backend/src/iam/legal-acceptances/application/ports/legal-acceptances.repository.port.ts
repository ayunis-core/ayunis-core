import type { LegalAcceptance } from 'src/iam/legal-acceptances/domain/legal-acceptance.entity';
import type { LegalAcceptanceType } from 'src/iam/legal-acceptances/domain/value-objects/legal-acceptance-type.enum';

export abstract class LegalAcceptancesRepository {
  abstract create(legalAcceptance: LegalAcceptance): Promise<void>;
  abstract findOne(
    orgId: string,
    type: LegalAcceptanceType,
    version: string,
  ): Promise<LegalAcceptance | null>;
}
