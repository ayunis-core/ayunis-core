import { ApiError, type ApiRequestInfo } from './api-error';

function isJson(response: Response): boolean {
  return (response.headers.get('Content-Type') ?? '').includes('json');
}

function parseJson(text: string): unknown {
  return text === '' ? undefined : (JSON.parse(text) as unknown);
}

async function errorBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!isJson(response)) return text;
  try {
    return parseJson(text);
  } catch {
    return text;
  }
}

export async function readResponse<T>(
  response: Response,
  request: ApiRequestInfo,
): Promise<T> {
  if (!response.ok)
    throw new ApiError(response.status, await errorBody(response), request);
  if (isJson(response)) return parseJson(await response.text()) as T;
  // Nest answers a void handler with 200/201 and no body or content type.
  if (!response.headers.has('Content-Type')) return undefined as T;
  return (await response.blob()) as T;
}
