import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import type { Consumption } from './consumptions/consumption';
import type { Attribution } from './value-objects/attribution';
import type { Charge } from './value-objects/charge';
import type { UsageCategory } from './value-objects/usage-category.enum';

/** One entry of the organization's credit ledger. */
export class Usage {
  public readonly id: UUID;
  public readonly organizationId: UUID;
  public readonly attribution: Attribution;
  public readonly category: UsageCategory;
  public readonly consumption: Consumption;
  /** `null` when the consumption has no price; counts as 0 credits. */
  public readonly charge: Charge | null;
  public readonly requestId: UUID;
  public readonly createdAt: Date;

  constructor(params: {
    id?: UUID;
    organizationId: UUID;
    attribution: Attribution;
    category: UsageCategory;
    consumption: Consumption;
    charge: Charge | null;
    requestId: UUID;
    createdAt?: Date;
  }) {
    this.id = params.id ?? randomUUID();
    this.organizationId = params.organizationId;
    this.attribution = params.attribution;
    this.category = params.category;
    this.consumption = params.consumption;
    this.charge = params.charge;
    this.requestId = params.requestId;
    this.createdAt = params.createdAt ?? new Date();
  }
}
