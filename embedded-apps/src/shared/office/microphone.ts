import { toast } from '@ayunis/ui/lib/toast';

const DEVICE_PERMISSION = 'DevicePermissionService';
const EXCEL_WEB_MICROPHONE_ID = 1;

function requestOutlookPermission(
  devicePermission: Office.DevicePermission,
  permissions: Office.DevicePermissionType[],
): Promise<boolean> {
  return new Promise((resolve, reject) => {
    devicePermission.requestPermissionsAsync(permissions, (result) => {
      if (result.status === Office.AsyncResultStatus.Succeeded) {
        resolve(result.value);
      } else {
        reject(new Error('Outlook did not grant microphone access'));
      }
    });
  });
}

function frameNeedsMicrophoneDelegation(): boolean {
  const { featurePolicy } = document as Document & {
    featurePolicy?: { allowsFeature(feature: string): boolean };
  };
  return featurePolicy?.allowsFeature('microphone') === false;
}

function supportsOfficeConsent(outlook: boolean): boolean {
  const outlookClient = Office.context.mailbox?.diagnostics?.hostName;
  const isConsentHost = outlook
    ? outlookClient === 'OutlookWebApp' || outlookClient === 'newOutlookWindows'
    : Office.context.platform === Office.PlatformType.OfficeOnline;

  // Office can expose the consent method without advertising the requirement set.
  return (
    isConsentHost &&
    (Office.context.requirements.isSetSupported(DEVICE_PERMISSION, '1.1') ||
      frameNeedsMicrophoneDelegation())
  );
}

async function microphoneRequiresReload(): Promise<boolean> {
  if (typeof Office === 'undefined') return false;

  const { host } = Office.context;
  const outlook = host === Office.HostType.Outlook;
  if (!supportsOfficeConsent(outlook)) return false;

  const { devicePermission, DevicePermissionType } = Office;
  const method = outlook ? 'requestPermissionsAsync' : 'requestPermissions';
  if (typeof devicePermission?.[method] !== 'function') return false;

  const microphone = DevicePermissionType.microphone;
  // Excel's web SDK can export "microphone" while its host expects the numeric ID.
  const usesExcelStringId =
    host === Office.HostType.Excel && String(microphone) === 'microphone';
  const permissions = [
    usesExcelStringId ? EXCEL_WEB_MICROPHONE_ID : microphone,
  ];
  try {
    return await (outlook
      ? requestOutlookPermission(devicePermission, permissions)
      : devicePermission.requestPermissions(permissions));
  } catch {
    throw new DOMException(
      'Office denied microphone access',
      'NotAllowedError',
    );
  }
}

interface ReloadCopy {
  readonly message: string;
  readonly label: string;
}

export function createOfficeMicrophoneAcquirer() {
  // Office applies a first grant to the iframe only after the pane reloads.
  let requiresReload = false;

  return async function acquireOfficeMicrophone(
    signal: AbortSignal,
    copy: ReloadCopy,
  ): Promise<MediaStream | null> {
    if (!requiresReload && (await microphoneRequiresReload())) {
      requiresReload = true;
    }
    if (signal.aborted) return null;
    if (requiresReload) {
      toast.info(copy.message, {
        id: 'office-microphone-reload',
        position: 'bottom-center',
        duration: Infinity,
        closeButton: true,
        action: { label: copy.label, onClick: () => window.location.reload() },
      });
      return null;
    }

    return navigator.mediaDevices.getUserMedia({ audio: true });
  };
}
