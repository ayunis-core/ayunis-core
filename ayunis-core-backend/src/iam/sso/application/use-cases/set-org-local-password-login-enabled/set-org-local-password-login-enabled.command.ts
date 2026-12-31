import type { UUID } from 'crypto';
import type { ReviewedSsoMapping } from 'src/iam/sso/domain/reviewed-sso-mapping';

export class SetOrgLocalPasswordLoginEnabledCommand {
  constructor(
    public readonly orgId: UUID,
    public readonly enabled: boolean,
    public readonly reviewedMapping?: ReviewedSsoMapping,
  ) {}
}
