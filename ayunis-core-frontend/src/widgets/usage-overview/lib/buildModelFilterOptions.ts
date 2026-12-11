interface PermittedModel {
  name: string;
  provider: string;
  providerDisplayName: string;
  displayName: string;
}

interface FilterOption {
  value: string;
  label: string;
}

export interface ModelFilterOption extends FilterOption {
  provider: string;
  modelName: string;
}

export interface ModelFilterOptions {
  providerOptions: FilterOption[];
  modelOptions: ModelFilterOption[];
  /** Map of provider key -> human-readable display name, for chart legends. */
  providerDisplayNames: Record<string, string>;
}

/**
 * Builds provider/model select options and the provider display-name lookup
 * from a list of permitted models. Shared by the own-org and super-admin
 * usage surfaces, which expose the same permitted-model shape.
 */
export function buildModelFilterOptions(
  permittedModels: PermittedModel[] | undefined,
): ModelFilterOptions {
  if (!permittedModels?.length) {
    return { providerOptions: [], modelOptions: [], providerDisplayNames: {} };
  }

  const providerMap = new Map<string, string>();
  const modelMap = new Map<string, ModelFilterOption>();
  for (const model of permittedModels) {
    if (!providerMap.has(model.provider)) {
      providerMap.set(model.provider, model.providerDisplayName);
    }
    const value = `${model.provider}:${model.name}`;
    if (!modelMap.has(value)) {
      modelMap.set(value, {
        value,
        label: model.displayName,
        provider: model.provider,
        modelName: model.name,
      });
    }
  }

  return {
    providerOptions: Array.from(providerMap.entries()).map(
      ([value, label]) => ({ value, label }),
    ),
    modelOptions: Array.from(modelMap.values()),
    providerDisplayNames: Object.fromEntries(providerMap),
  };
}
