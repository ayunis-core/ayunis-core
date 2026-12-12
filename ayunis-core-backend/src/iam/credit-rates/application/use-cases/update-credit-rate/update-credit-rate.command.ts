import type { UUID } from 'crypto';

export class UpdateCreditRateCommand {
  constructor(
    public readonly creditRateId: UUID,
    public readonly name?: string,
    public readonly creditsPerEuro?: number,
    public readonly isDefault?: boolean,
  ) {}
}
