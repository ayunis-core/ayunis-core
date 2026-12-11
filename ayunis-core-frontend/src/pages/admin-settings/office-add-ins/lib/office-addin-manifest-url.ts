export type OfficeAddinHost = 'excel' | 'outlook' | 'word';

// A production build calls the API on its own origin ('/api'); development
// points at the backend's absolute address.
export function officeAddinManifestUrl(
  host: OfficeAddinHost,
  apiBaseUrl: string,
  origin: string,
): string {
  return new URL(`${apiBaseUrl}/office-addins/${host}/manifest.xml`, origin)
    .href;
}
