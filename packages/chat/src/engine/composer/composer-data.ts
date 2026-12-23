import { useCapabilities } from '#/engine/capabilities/use-capabilities.ts';
import { useSessionData } from '#/engine/client/use-session-data.ts';

function modelPlaceholder({
  isLoading,
  isError,
  data,
}: Readonly<{ isLoading: boolean; isError: boolean; data?: unknown }>) {
  if (isLoading) return 'Loading models...';
  if (isError) return 'Error loading models';
  if (!data) return 'No models available';
  return 'Select a model';
}

export function useComposerModels() {
  const permitted = useSessionData('permittedModels');
  // Resolutions follow grants, catalog flags and mode lists, which admins
  // change server-side; a cached copy can point at a model no longer allowed.
  const modes = useSessionData('modelModes', { staleTime: 0 });
  return {
    models: permitted.data ?? [],
    resolutions: modes.data ?? [],
    placeholder: modelPlaceholder(permitted),
    unavailable: permitted.isLoading || permitted.isError || !permitted.data,
    loading: permitted.isPending,
    loaded: permitted.isSuccess,
  };
}

export type ComposerModels = ReturnType<typeof useComposerModels>;

export function useComposerEnvironment() {
  const capabilities = useCapabilities();
  // The default retries would leave the composer disabled for seconds
  // during an outage of the access endpoint.
  const academy = useSessionData('academyStatus', { retry: false });
  return {
    voice: capabilities.voice,
    // An outage of the access endpoint must never lock people out.
    academyGated: academy.data ? !academy.data.allowed : false,
    documents: capabilities.documentUploads,
  };
}

export type ComposerEnvironment = ReturnType<typeof useComposerEnvironment>;
