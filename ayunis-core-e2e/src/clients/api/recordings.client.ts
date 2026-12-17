import type { APIRequestContext, APIResponse } from "@playwright/test";
import { config } from "../../config";
import type {
  CreateRecordingDto,
  CreateRecordingUploadDto,
  RecordingResponseDto,
  RecordingSpeakerDto,
  RecordingTranscriptTurnDto,
  RecordingTransferOwnerDto,
} from "../generated/ayunisCoreAPI.schemas";
import { generatedApi } from "./generated-api";
import { BUILT_IN_RECORDING_TEMPLATE_ID } from "./recording-templates.client";

export function createRecording(
  api: APIRequestContext,
  recording: CreateRecordingDto,
): Promise<RecordingResponseDto> {
  return generatedApi.recordingsControllerCreate(recording, { api });
}

export function getRecording(
  api: APIRequestContext,
  recordingId: string,
): Promise<RecordingResponseDto> {
  return generatedApi.recordingsControllerFindOne(recordingId, { api });
}

export async function listRecordingIds(
  api: APIRequestContext,
): Promise<string[]> {
  const { data } = await generatedApi.recordingsControllerFindAll(
    { ownerType: "personal" },
    { api },
  );
  return data.map(({ id }) => id);
}

export function changeRecordingOwner(
  api: APIRequestContext,
  recordingId: string,
  owner: RecordingTransferOwnerDto,
): Promise<RecordingResponseDto> {
  return generatedApi.recordingsControllerChangeOwner(recordingId, owner, {
    api,
  });
}

// Raw requests for asserting the status of calls that may be denied; `apiURL`
// targets another backend (e.g. the one started with recordings disabled).
export function requestRecordings(
  api: APIRequestContext,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.get(`${apiURL}/api/recordings`, {
    params: { ownerType: "personal" },
  });
}

export function requestRecording(
  api: APIRequestContext,
  recordingId: string,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.get(`${apiURL}/api/recordings/${recordingId}`);
}

export function requestRecordingCreation(
  api: APIRequestContext,
  recording: CreateRecordingDto,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.post(`${apiURL}/api/recordings`, { data: recording });
}

export function requestRecordingRename(
  api: APIRequestContext,
  recordingId: string,
  name: string,
): Promise<APIResponse> {
  return api.patch(`${config.apiURL}/api/recordings/${recordingId}`, {
    data: { name },
  });
}

export function requestRecordingOwnerChange(
  api: APIRequestContext,
  recordingId: string,
  owner: RecordingTransferOwnerDto,
): Promise<APIResponse> {
  return api.patch(`${config.apiURL}/api/recordings/${recordingId}/owner`, {
    data: owner,
  });
}

export function requestRecordingDeletion(
  api: APIRequestContext,
  recordingId: string,
): Promise<APIResponse> {
  return api.delete(`${config.apiURL}/api/recordings/${recordingId}`);
}

export interface AudioFile {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

/**
 * The browser's direct upload: reserve, PUT to storage, complete. The first
 * minutes come from the template, the built-in one unless another is given.
 */
export async function uploadRecordingAudio(
  api: APIRequestContext,
  recordingId: string,
  file: AudioFile,
  {
    templateId = BUILT_IN_RECORDING_TEMPLATE_ID,
    beforeComplete,
  }: {
    templateId?: string;
    /** Runs once the upload is admitted and stored, before it is completed. */
    beforeComplete?: () => Promise<unknown>;
  } = {},
): Promise<RecordingResponseDto> {
  const session = await generatedApi.recordingUploadsControllerCreateUpload(
    recordingId,
    {
      fileName: file.name,
      mimeType: file.mimeType,
      fileSize: file.buffer.length,
      templateId,
    },
    { api },
  );
  const signed = await generatedApi.sourceUploadsControllerSign(
    session.id,
    { method: "PUT" },
    { api },
  );
  const stored = await api.put(signed.url, { data: file.buffer });
  if (!stored.ok()) {
    throw new Error(`Storing the recording answered ${stored.status()}`);
  }
  await beforeComplete?.();
  return generatedApi.recordingUploadsControllerCompleteUpload(
    recordingId,
    session.id,
    { templateId },
    { api },
  );
}

export async function getRecordingTranscript(
  api: APIRequestContext,
  recordingId: string,
): Promise<RecordingTranscriptTurnDto[]> {
  const { turns } = await generatedApi.recordingsControllerTranscript(
    recordingId,
    { api },
  );
  return turns;
}

/** Without a `templateId`, the upload is for minutes from the built-in template. */
export function requestRecordingUpload(
  api: APIRequestContext,
  recordingId: string,
  {
    templateId = BUILT_IN_RECORDING_TEMPLATE_ID,
    ...upload
  }: Omit<CreateRecordingUploadDto, "templateId"> & { templateId?: string },
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.post(`${apiURL}/api/recordings/${recordingId}/uploads`, {
    data: { ...upload, templateId },
  });
}

export function requestRecordingUploadCompletion(
  api: APIRequestContext,
  recordingId: string,
  uploadId: string,
  templateId = BUILT_IN_RECORDING_TEMPLATE_ID,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.post(
    `${apiURL}/api/recordings/${recordingId}/uploads/${uploadId}/complete`,
    { data: { templateId } },
  );
}

/** A raw upload reservation, also one the API must refuse as malformed. */
export function requestRecordingUploadWithBody(
  api: APIRequestContext,
  recordingId: string,
  body: Record<string, unknown>,
): Promise<APIResponse> {
  return api.post(`${config.apiURL}/api/recordings/${recordingId}/uploads`, {
    data: body,
  });
}

export function requestRecordingTranscript(
  api: APIRequestContext,
  recordingId: string,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.get(`${apiURL}/api/recordings/${recordingId}/transcript`);
}

/** The id of the minutes generated with the recording's audio, listed first. */
export async function getCreatedSummaryId(
  api: APIRequestContext,
  recordingId: string,
): Promise<string> {
  const [created] = (await getRecording(api, recordingId)).summaries;
  if (!created) throw new Error(`Recording ${recordingId} has no minutes`);
  return created.id;
}

export async function getRecordingSummary(
  api: APIRequestContext,
  recordingId: string,
  summaryId: string,
): Promise<string> {
  const { content } = await generatedApi.recordingSummaryControllerSummary(
    recordingId,
    summaryId,
    { api },
  );
  return content;
}

export function requestRecordingSummary(
  api: APIRequestContext,
  recordingId: string,
  summaryId: string,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.get(
    `${apiURL}/api/recordings/${recordingId}/summaries/${summaryId}`,
  );
}

export function requestRecordingSummaryExport(
  api: APIRequestContext,
  recordingId: string,
  summaryId: string,
  format: "docx" | "pdf",
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.get(
    `${apiURL}/api/recordings/${recordingId}/summaries/${summaryId}/export`,
    { params: { format } },
  );
}

export function requestRecordingSummaryEdit(
  api: APIRequestContext,
  recordingId: string,
  summaryId: string,
  content: string,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.put(
    `${apiURL}/api/recordings/${recordingId}/summaries/${summaryId}`,
    { data: { content } },
  );
}

export function requestRecordingSummaryRetry(
  api: APIRequestContext,
  recordingId: string,
  summaryId: string,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.post(
    `${apiURL}/api/recordings/${recordingId}/summaries/${summaryId}/retry`,
  );
}

export function requestRecordingSummaryAddition(
  api: APIRequestContext,
  recordingId: string,
  templateId: string,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.post(`${apiURL}/api/recordings/${recordingId}/summaries`, {
    data: { templateId },
  });
}

export function requestRecordingSummaryDeletion(
  api: APIRequestContext,
  recordingId: string,
  summaryId: string,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.delete(
    `${apiURL}/api/recordings/${recordingId}/summaries/${summaryId}`,
  );
}

/** The speakers as the transcript and the minutes created with the audio report them. */
export async function getRecordingSpeakers(
  api: APIRequestContext,
  recordingId: string,
): Promise<{
  transcript: RecordingSpeakerDto[];
  summary: RecordingSpeakerDto[];
}> {
  const summaryId = await getCreatedSummaryId(api, recordingId);
  const [transcript, summary] = await Promise.all([
    generatedApi.recordingsControllerTranscript(recordingId, { api }),
    generatedApi.recordingSummaryControllerSummary(recordingId, summaryId, {
      api,
    }),
  ]);
  return { transcript: transcript.speakers, summary: summary.speakers };
}

export function requestRecordingSpeakerRename(
  api: APIRequestContext,
  recordingId: string,
  label: string,
  name: string | null,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.patch(`${apiURL}/api/recordings/${recordingId}/speakers`, {
    data: { label, name },
  });
}
