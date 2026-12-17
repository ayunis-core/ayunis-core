import type { APIRequestContext, APIResponse } from '@playwright/test';
import { config } from '../../config';
import type { CreateSourceUploadDto } from '../generated/ayunisCoreAPI.schemas';
import { BUILT_IN_RECORDING_TEMPLATE_ID } from './recording-templates.client';

export type SourceUploadTarget =
  | 'threads'
  | 'knowledge-bases'
  | 'skills'
  | 'recordings';

/**
 * Raw response of reserving a direct upload, for the status a principal gets.
 * A recording's upload also needs the template of its first minutes; the
 * built-in one is sent.
 */
export function requestSourceUpload(
  api: APIRequestContext,
  target: SourceUploadTarget,
  targetId: string,
  upload: CreateSourceUploadDto,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.post(`${apiURL}/api/${target}/${targetId}/uploads`, {
    data:
      target === 'recordings'
        ? { ...upload, templateId: BUILT_IN_RECORDING_TEMPLATE_ID }
        : upload,
  });
}
