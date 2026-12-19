const PNG_DATA_URL_PREFIX = 'data:image/png;base64,';

export function isPngDataUrl(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith(PNG_DATA_URL_PREFIX);
}
