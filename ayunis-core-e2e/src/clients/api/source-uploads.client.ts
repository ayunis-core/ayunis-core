import type { APIRequestContext, APIResponse } from '@playwright/test';
import { config } from '../../config';
import type { CreateSourceUploadDto } from '../generated/ayunisCoreAPI.schemas';

export type SourceUploadTarget =
  | 'threads'
  | 'knowledge-bases'
  | 'skills'
  | 'recordings';

/** Raw response of reserving a direct upload, for the status a principal gets. */
export function requestSourceUpload(
  api: APIRequestContext,
  target: SourceUploadTarget,
  targetId: string,
  upload: CreateSourceUploadDto,
  apiURL = config.apiURL,
): Promise<APIResponse> {
  return api.post(`${apiURL}/api/${target}/${targetId}/uploads`, {
    data: upload,
  });
}
