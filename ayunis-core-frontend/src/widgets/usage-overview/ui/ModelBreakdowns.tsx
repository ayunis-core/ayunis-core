import { useMemo, useState } from 'react';
import { ProviderConsumptionWidget } from '@/widgets/provider-consumption-chart';
import { ModelDistributionWidget } from '@/widgets/model-distribution-chart';
import { buildModelFilterOptions } from '@/widgets/usage-overview/lib/buildModelFilterOptions';
import type { ModelBreakdownHooks } from '@/widgets/usage-overview/model/types';
import { ModelBreakdownFilters } from './ModelBreakdownFilters';

interface ModelBreakdownsProps {
  hooks: ModelBreakdownHooks;
  startDate: string;
  endDate: string;
}

export function ModelBreakdowns({
  hooks,
  startDate,
  endDate,
}: Readonly<ModelBreakdownsProps>) {
  const [selectedProvider, setSelectedProvider] = useState<
    string | undefined
  >();
  const [selectedModel, setSelectedModel] = useState<string | undefined>();

  const { data: permittedModels } = hooks.usePermittedModels();
  const { providerOptions, modelOptions, providerDisplayNames } = useMemo(
    () => buildModelFilterOptions(permittedModels),
    [permittedModels],
  );
  const modelFilter = modelOptions.find(
    (option) => option.value === selectedModel,
  );

  const {
    data: providerChart,
    isLoading: providerLoading,
    error: providerError,
  } = hooks.useProviderUsageChart({
    startDate,
    endDate,
    provider: selectedProvider,
  });
  const {
    data: modelDistribution,
    isLoading: modelLoading,
    error: modelError,
  } = hooks.useModelDistribution({
    startDate,
    endDate,
    provider: modelFilter?.provider,
    modelName: modelFilter?.modelName,
  });

  return (
    <div data-testid="usage-model-breakdowns" className="space-y-8">
      <ModelBreakdownFilters
        selectedProvider={selectedProvider}
        onProviderChange={setSelectedProvider}
        selectedModel={selectedModel}
        onModelChange={setSelectedModel}
        providerOptions={providerOptions}
        modelOptions={modelOptions}
      />

      <ProviderConsumptionWidget
        timeSeries={providerChart?.timeSeries}
        providerDisplayNames={providerDisplayNames}
        isLoading={providerLoading}
        error={providerError}
      />

      <ModelDistributionWidget
        models={modelDistribution?.models}
        isLoading={modelLoading}
        error={modelError}
      />
    </div>
  );
}
