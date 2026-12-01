import { toast } from '@ayunis/ui/lib/toast';

const DEVICE_PERMISSION = 'DevicePermissionService';

function requestOutlookPermission(
  permissions: Office.DevicePermissionType[],
): Promise<boolean> {
  return new Promise((resolve, reject) => {
    Office.devicePermission.requestPermissionsAsync(permissions, (result) => {
      if (result.status === Office.AsyncResultStatus.Succeeded) {
        resolve(result.value);
      } else {
        reject(new Error('Outlook did not grant microphone access'));
      }
    });
  });
}

async function microphoneRequiresReload(): Promise<boolean> {
  if (
    typeof Office === 'undefined' ||
    !Office.context.requirements.isSetSupported(DEVICE_PERMISSION, '1.1')
  ) {
    return false;
  }

  const outlook = Office.context.host === Office.HostType.Outlook;
  const requiresConsent = outlook
    ? Office.context.mailbox?.diagnostics?.hostName === 'OutlookWebApp'
    : Office.context.platform === Office.PlatformType.OfficeOnline;
  if (!requiresConsent) return false;

  const permissions = [Office.DevicePermissionType.microphone];
  try {
    return await (outlook
      ? requestOutlookPermission(permissions)
      : Office.devicePermission.requestPermissions(permissions));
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
