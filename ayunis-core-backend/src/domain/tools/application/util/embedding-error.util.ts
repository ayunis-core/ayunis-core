import { ModelNotFoundByIdError } from 'src/domain/models/application/models.errors';
import { ModelError } from 'src/domain/models/domain/models.errors';
import {
  EmbeddingsProviderNotFoundError,
  NoEmbeddingsProviderAvailableError,
  EmbeddingsError,
} from 'src/domain/rag/embeddings/application/embeddings.errors';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';

function configurationErrorMessage(error: unknown): string | undefined {
  if (error instanceof ModelNotFoundByIdError) {
    return 'No embedding model is available for your organization. Please contact your administrator to enable an embedding model.';
  }
  if (error instanceof EmbeddingsProviderNotFoundError) {
    return 'The embedding provider is not configured. Please contact your administrator to set up the embedding provider.';
  }
  if (error instanceof NoEmbeddingsProviderAvailableError) {
    return 'The embedding provider is not available. Please check the configuration or contact your administrator.';
  }
  if (error instanceof ModelError || error instanceof EmbeddingsError) {
    return 'There is an issue with the embedding model configuration. Please contact your administrator.';
  }
  return undefined;
}

export function handleEmbeddingError(error: unknown, toolName: string): never {
  const configurationMessage = configurationErrorMessage(error);
  if (configurationMessage) {
    throw new ToolExecutionFailedError({
      toolName,
      message: configurationMessage,
      exposeToLLM: true,
      metadata: { error: (error as Error).message },
    });
  }

  const errorMessage = error instanceof Error ? error.message : String(error);
  if (errorMessage.includes('different vector dimensions')) {
    throw new ToolExecutionFailedError({
      toolName,
      message:
        'This content was indexed with a different embedding model than is currently configured. Please contact your administrator.',
      exposeToLLM: true,
      metadata: { error: errorMessage },
    });
  }

  throw new ToolExecutionFailedError({
    toolName,
    message: error instanceof Error ? error.message : 'Unknown error',
    exposeToLLM: false,
    metadata: {
      error: error instanceof Error ? error.message : 'Unknown error',
    },
  });
}
