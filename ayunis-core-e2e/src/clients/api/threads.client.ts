import type { APIRequestContext, APIResponse } from '@playwright/test';
import type {
  CreateThreadDto,
  GetThreadResponseDto,
} from '../generated/ayunisCoreAPI.schemas';
import { generatedApi } from './generated-api';
import { config } from '../../config';

export async function createEmptyThread(
  api: APIRequestContext,
  permittedModelId: string,
): Promise<GetThreadResponseDto> {
  return generatedApi.threadsControllerCreate(
    { modelId: permittedModelId, isAnonymous: false },
    { api },
  );
}

export function requestThreadCreation(
  api: APIRequestContext,
  body: CreateThreadDto,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.post(`${apiURL}/api/threads`, { data: body });
}

export function getThread(
  api: APIRequestContext,
  threadId: string,
): Promise<GetThreadResponseDto> {
  return generatedApi.threadsControllerFindOne(threadId, { api });
}

export async function attachMcpIntegration(
  api: APIRequestContext,
  threadId: string,
  integrationId: string,
): Promise<void> {
  await generatedApi.threadMcpIntegrationsControllerAddMcpIntegration(
    threadId,
    integrationId,
    { api },
  );
}

export function sendThreadMessage(
  api: APIRequestContext,
  threadId: string,
  text: string,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.post(`${apiURL}/api/runs/send-message`, {
    multipart: { threadId, text, streaming: 'true' },
  });
}

export function sendThreadMessageWithImage(
  api: APIRequestContext,
  threadId: string,
  text: string,
  image: { name: string; mimeType: string; buffer: Buffer },
): Promise<APIResponse> {
  return api.post(`${config.apiURL}/api/runs/send-message`, {
    multipart: { threadId, text, streaming: 'true', images: image },
  });
}

/** The browser's direct upload of a file to a chat; the source's id. */
export async function uploadThreadFile(
  api: APIRequestContext,
  threadId: string,
  file: { name: string; mimeType: string; buffer: Buffer },
): Promise<string> {
  const session = await generatedApi.threadSourcesControllerCreateUpload(
    threadId,
    {
      fileName: file.name,
      mimeType: file.mimeType,
      fileSize: file.buffer.length,
    },
    { api },
  );
  const signed = await generatedApi.sourceUploadsControllerSign(
    session.id,
    { method: 'PUT' },
    { api },
  );
  const stored = await api.put(signed.url, { data: file.buffer });
  if (!stored.ok()) {
    throw new Error(`Storing the file answered ${stored.status()}`);
  }
  const [source] = await generatedApi.threadSourcesControllerCompleteUpload(
    threadId,
    session.id,
    { api },
  );
  return source.id;
}

// The multipart upload predating direct uploads: the source gets no stored
// original.
export async function uploadLegacyThreadPdf(
  api: APIRequestContext,
  threadId: string,
  filename: string,
  buffer: Buffer,
): Promise<string> {
  const response = await api.post(
    `${config.apiURL}/api/threads/${threadId}/sources/file`,
    {
      multipart: {
        file: { name: filename, mimeType: 'application/pdf', buffer },
      },
    },
  );
  if (!response.ok()) {
    throw new Error(`Legacy upload failed: ${response.status()}`);
  }
  const [source] = (await response.json()) as { id: string }[];
  return source.id;
}

export function uploadThreadTextSource(
  api: APIRequestContext,
  threadId: string,
  filename: string,
  content: string,
): Promise<APIResponse> {
  return api.post(`${config.apiURL}/api/threads/${threadId}/sources/file`, {
    multipart: {
      file: {
        name: filename,
        mimeType: 'text/plain',
        buffer: Buffer.from(content, 'utf8'),
      },
    },
  });
}

export function uploadThreadCsv(
  api: APIRequestContext,
  threadId: string,
  filename: string,
  content: string,
): Promise<APIResponse> {
  return api.post(`${config.apiURL}/api/threads/${threadId}/sources/file`, {
    multipart: {
      file: {
        name: filename,
        mimeType: 'text/csv',
        buffer: Buffer.from(content, 'utf8'),
      },
    },
  });
}

export function getThreadAiContextResponse(
  api: APIRequestContext,
  threadId: string,
): Promise<APIResponse> {
  return api.get(`${config.apiURL}/api/threads/${threadId}/ai-context`);
}

/** `apiURL` targets another backend, e.g. the one with recordings disabled. */
export function getThreadSourceCitationResponse(
  api: APIRequestContext,
  threadId: string,
  chunkId: string | null,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  if (!chunkId) throw new Error('A source citation chunk ID is required');
  return api.get(`${apiURL}/api/threads/${threadId}/source-chunks/${chunkId}`);
}

export function getGeneratedImageResponse(
  api: APIRequestContext,
  threadId: string,
  imageId: string,
): Promise<APIResponse> {
  return api.get(
    `${config.apiURL}/api/threads/${threadId}/generated-images/${imageId}`,
  );
}

export function getMessageImageResponse(
  api: APIRequestContext,
  threadId: string,
  messageId: string,
  index = 0,
): Promise<APIResponse> {
  return api.get(
    `${config.apiURL}/api/threads/${threadId}/messages/${messageId}/images/${index}`,
  );
}

export async function deleteThread(
  api: APIRequestContext,
  threadId: string,
): Promise<void> {
  await generatedApi.threadsControllerDelete(threadId, { api });
}
