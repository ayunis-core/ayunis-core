import type { ModelPricingFormData } from '@/pages/super-admin-settings/models-catalog/model/types';

// The update keeps omitted costs, so an emptied price field must be sent as
// null to remove the stored price.
export function toTokenCostUpdate(data: ModelPricingFormData) {
  return {
    inputTokenCost: data.inputTokenCost ?? null,
    outputTokenCost: data.outputTokenCost ?? null,
  };
}
