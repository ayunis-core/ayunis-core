import {
  academyAccessControllerGetStatus,
  accessibleEnvironmentsControllerList,
  appControllerFeatureToggles,
  getAcademyAccessControllerGetStatusQueryKey,
  getAccessibleEnvironmentsControllerListQueryKey,
  getActiveRunsControllerFindActiveQueryKey,
  getAppControllerFeatureTogglesQueryKey,
  getFavoritesControllerFindAllQueryKey,
  getModelModeDefaultsControllerGetDefaultSelectionQueryKey,
  getModelModesControllerGetModelModesQueryKey,
  getModelsControllerGetPermittedLanguageModelsQueryKey,
  getModelsControllerIsEmbeddingModelEnabledQueryKey,
  getOrgChatSettingsControllerGetChatStartDefaultsQueryKey,
  getThreadsControllerFindAllQueryKey,
  getThreadsControllerFindOneQueryKey,
  getThreadSourceCitationsControllerGetSourceCitationQueryKey,
  getThreadSourcesControllerGetProcessingProgressQueryKey,
  modelModeDefaultsControllerGetDefaultSelection,
  modelModesControllerGetModelModes,
  modelsControllerGetPermittedLanguageModels,
  modelsControllerIsEmbeddingModelEnabled,
  orgChatSettingsControllerGetChatStartDefaults,
  threadKnowledgeBasesControllerAddKnowledgeBase,
  threadMcpIntegrationsControllerAddMcpIntegration,
  threadMessagesControllerEdit,
  threadsControllerCreate,
  threadsControllerDelete,
  threadsControllerFindAll,
  threadsControllerFindOne,
  threadsControllerUnmaskPiiMask,
  threadsControllerUpdateTitle,
  threadSourceCitationsControllerGetSourceCitation,
  threadSourcesControllerCompleteUpload,
  threadSourcesControllerCreateUpload,
  threadSourcesControllerGetProcessingProgress,
  threadSourcesControllerRemoveSource,
  transcriptionsControllerTranscribe,
} from '@ayunis/api-client/endpoints';
import { apiFetch, getApiTransport } from '@ayunis/api-client/transport';
import type {
  ChatClient,
  ChatMessagesClient,
  ChatQueryKeys,
  ChatSessionClient,
  ChatSourcesClient,
  ChatThreadsClient,
} from '#/engine/client/chat-client.ts';
import { createUserRuns } from './user-runs';
import { userCapabilities } from './user-capabilities';

/** The generated keys, which the web app also refreshes the chat's data by. */
const keys: ChatQueryKeys = {
  thread: getThreadsControllerFindOneQueryKey,
  threads: getThreadsControllerFindAllQueryKey,
  threadLists: () => [
    getThreadsControllerFindAllQueryKey(),
    getFavoritesControllerFindAllQueryKey(),
  ],
  activeRuns: getActiveRunsControllerFindActiveQueryKey,
  processingProgress: getThreadSourcesControllerGetProcessingProgressQueryKey,
  sourceCitation: getThreadSourceCitationsControllerGetSourceCitationQueryKey,
  permittedModels: getModelsControllerGetPermittedLanguageModelsQueryKey,
  modelModes: getModelModesControllerGetModelModesQueryKey,
  defaultModelSelection:
    getModelModeDefaultsControllerGetDefaultSelectionQueryKey,
  chatStartDefaults: getOrgChatSettingsControllerGetChatStartDefaultsQueryKey,
  featureToggles: getAppControllerFeatureTogglesQueryKey,
  academyStatus: getAcademyAccessControllerGetStatusQueryKey,
  embeddingModelEnabled: getModelsControllerIsEmbeddingModelEnabledQueryKey,
  accessibleEnvironments: getAccessibleEnvironmentsControllerListQueryKey,
  capabilities: () => ['chat', 'capabilities'],
};

const threads: ChatThreadsClient = {
  list: threadsControllerFindAll,
  get: threadsControllerFindOne,
  create: threadsControllerCreate,
  rename: (threadId, title, signal) =>
    threadsControllerUpdateTitle(threadId, { title }, signal),
  delete: threadsControllerDelete,
  addKnowledgeBase: threadKnowledgeBasesControllerAddKnowledgeBase,
  addIntegration: threadMcpIntegrationsControllerAddMcpIntegration,
  unmaskPii: (threadId, maskId) =>
    threadsControllerUnmaskPiiMask(threadId, maskId),
  sourceCitation: threadSourceCitationsControllerGetSourceCitation,
};

const messages: ChatMessagesClient = {
  edit: (threadId, messageId, text) =>
    threadMessagesControllerEdit(threadId, messageId, { text }),
  image: (threadId, messageId, index) => {
    const path = `/threads/${threadId}/messages/${messageId}/images/${index}`;
    const transport = getApiTransport();
    // A cookie reaches the API from an <img>; a Bearer token can't.
    if (transport.credentials === 'include')
      return { kind: 'url', url: `${transport.baseUrl}${path}` };
    return {
      kind: 'fetch',
      fetch: async (signal) => {
        const response = await transport.fetch(path, { signal });
        return response.ok ? response.blob() : undefined;
      },
    };
  },
};

const sources: ChatSourcesClient = {
  upload: async (threadId, file, signal, onProgress) => {
    const { uploadSourceFile } =
      await import('@ayunis/api-client/source-upload');
    return uploadSourceFile(
      file,
      {
        createSession: (upload, uploadSignal) =>
          threadSourcesControllerCreateUpload(
            threadId,
            {
              fileName: upload.name,
              mimeType: upload.type,
              fileSize: upload.size,
            },
            uploadSignal,
          ),
        complete: (uploadId, uploadSignal) =>
          threadSourcesControllerCompleteUpload(
            threadId,
            uploadId,
            uploadSignal,
          ),
      },
      signal,
      onProgress,
    );
  },
  remove: (threadId, sourceId) =>
    threadSourcesControllerRemoveSource(threadId, sourceId),
  processingProgress: threadSourcesControllerGetProcessingProgress,
};

const session: ChatSessionClient = {
  permittedModels: modelsControllerGetPermittedLanguageModels,
  modelModes: modelModesControllerGetModelModes,
  defaultModelSelection: modelModeDefaultsControllerGetDefaultSelection,
  chatStartDefaults: orgChatSettingsControllerGetChatStartDefaults,
  featureToggles: appControllerFeatureToggles,
  academyStatus: academyAccessControllerGetStatus,
  embeddingModelEnabled: modelsControllerIsEmbeddingModelEnabled,
  accessibleEnvironments: accessibleEnvironmentsControllerList,
  capabilities: userCapabilities,
};

/**
 * Posts with fetch rather than the generated client so playback can start on
 * the first audio chunk instead of the complete file.
 */
const speech: ChatClient['speech'] = async (body, signal) => {
  const response = await apiFetch('/speech', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok || !response.body) {
    throw new Error(`Speech request failed with status ${response.status}`);
  }
  return response.body;
};

/**
 * The chat client of the signed-in user, on the configured
 * `@ayunis/api-client` transport.
 */
export function createUserChatClient(): ChatClient {
  return {
    keys,
    threads,
    messages,
    runs: createUserRuns(),
    sources,
    session,
    transcribe: (audio, signal) =>
      transcriptionsControllerTranscribe({ file: audio }, signal),
    speech,
  };
}
