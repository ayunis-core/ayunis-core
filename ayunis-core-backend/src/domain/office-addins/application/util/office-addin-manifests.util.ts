import type { ManifestSurfaceId } from 'src/config/surface-registry';
import { renderOutlookManifest } from './render-outlook-manifest.util';
import {
  renderTaskPaneManifest,
  type TaskPaneHost,
} from './render-task-pane-manifest.util';

const EXCEL: TaskPaneHost = {
  surface: 'excel',
  name: 'Excel',
  displayName: {
    'de-DE': 'Ayunis Core für Excel',
    'en-US': 'Ayunis Core for Excel',
  },
  description: {
    'de-DE': 'Ihr KI-Assistent Ayunis Core direkt in Excel.',
    'en-US': 'Your Ayunis Core AI assistant, right inside Excel.',
  },
  permissions: 'ReadWriteDocument',
  addinIdNamespace: 'f2db59e8-5968-4f6b-9d2a-1cbcd6e53453',
  version: '1.0.1',
  officeHost: 'Workbook',
  // The minimum for the values-only used-range reads of the task pane.
  requirementSet: { name: 'ExcelApi', minVersion: '1.2' },
};

export const OFFICE_ADDIN_MANIFESTS: Record<
  ManifestSurfaceId,
  (frontendBaseUrl: string) => string
> = {
  outlook: renderOutlookManifest,
  excel: (frontendBaseUrl) => renderTaskPaneManifest(EXCEL, frontendBaseUrl),
};

export function isManifestSurface(
  surface: string,
): surface is ManifestSurfaceId {
  return Object.hasOwn(OFFICE_ADDIN_MANIFESTS, surface);
}
