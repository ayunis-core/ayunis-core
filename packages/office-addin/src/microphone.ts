import { toast } from '@ayunis/ui/lib/toast';

const DEVICE_PERMISSION = 'DevicePermissionService';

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

type OfficeConsent = 'capture' | 'reload' | 'unavailable';

// Excel on the web fails the consent call itself for every add-in (OfficeDev/office-js#7092).
function isOfficeHostFailure(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'GeneralException'
  );
}

async function requestOfficeConsent(): Promise<OfficeConsent> {
  if (typeof Office === 'undefined') return 'capture';

  const outlook = Office.context.host === Office.HostType.Outlook;
  if (!supportsOfficeConsent(outlook)) return 'capture';

  const { devicePermission, DevicePermissionType } = Office;
  const method = outlook ? 'requestPermissionsAsync' : 'requestPermissions';
  if (typeof devicePermission?.[method] !== 'function') return 'capture';

  const permissions = [DevicePermissionType.microphone];
  try {
    const firstGrant = await (outlook
      ? requestOutlookPermission(devicePermission, permissions)
      : devicePermission.requestPermissions(permissions));
    return firstGrant ? 'reload' : 'capture';
  } catch (error) {
    if (isOfficeHostFailure(error)) return 'unavailable';
    throw new DOMException(
      'Office denied microphone access',
      'NotAllowedError',
    );
  }
}

interface MicrophoneCopy {
  readonly message: string;
  readonly label: string;
  readonly unavailable: string;
}

export function createOfficeMicrophoneAcquirer() {
  // Office applies a first grant to the iframe only after the pane reloads.
  let requiresReload = false;

  return async function acquireOfficeMicrophone(
    signal: AbortSignal,
    copy: MicrophoneCopy,
  ): Promise<MediaStream | null> {
    const consent = requiresReload ? 'reload' : await requestOfficeConsent();
    requiresReload = consent === 'reload';
    if (signal.aborted) return null;
    if (consent === 'unavailable') {
      toast.error(copy.unavailable, {
        id: 'office-microphone-unavailable',
        position: 'bottom-center',
      });
      return null;
    }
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
