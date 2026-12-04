import type { UUID } from 'crypto';
import type { ModelMode } from 'src/domain/models/domain/value-objects/model-mode.enum';
import type { Consumption } from 'src/domain/usage/domain/consumptions/consumption';
import type { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import type { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';

export class CollectUsageCommand {
  public readonly organizationId: UUID;
  /** Passed by the caller; a missing user is never turned into the organization. */
  public readonly attribution: Attribution;
  public readonly category: UsageCategory;
  public readonly consumption: Consumption;
  public readonly requestId?: UUID;
  /** `null` when the user picked the model; omitted when no chat model was selected. */
  public readonly mode?: ModelMode | null;

  constructor(params: {
    organizationId: UUID;
    attribution: Attribution;
    category: UsageCategory;
    consumption: Consumption;
    requestId?: UUID;
    mode?: ModelMode | null;
  }) {
    this.organizationId = params.organizationId;
    this.attribution = params.attribution;
    this.category = params.category;
    this.consumption = params.consumption;
    this.requestId = params.requestId;
    this.mode = params.mode;
  }
}
