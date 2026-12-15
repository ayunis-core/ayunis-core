import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from '@ayunis/ui/lib/toast';
import { createOfficeMicrophoneAcquirer } from './microphone';

vi.mock('@ayunis/ui/lib/toast', () => ({
  toast: { info: vi.fn(), error: vi.fn() },
}));
const reloadCopy = {
  message: 'Reload before dictating',
  label: 'Reload add-in',
  unavailable: 'Dictation is unavailable here',
};

const stream = new EventTarget();
const getUserMedia = vi.fn().mockResolvedValue(stream);
const requestPermissions =
  vi.fn<(permissions: Office.DevicePermissionType[]) => Promise<boolean>>();
const requestPermissionsAsync =
  vi.fn<
    (
      permissions: Office.DevicePermissionType[],
      callback: (
        result: Pick<Office.AsyncResult<boolean>, 'status' | 'value'>,
      ) => void,
    ) => void
  >();

function stubOffice(
  platform = 'OfficeOnline',
  supportsDevicePermission = true,
  host = 'Excel',
  outlookClient: string | null = 'OutlookWebApp',
) {
  vi.stubGlobal('Office', {
    PlatformType: { OfficeOnline: 'OfficeOnline' },
    HostType: { Excel: 'Excel', Outlook: 'Outlook' },
    AsyncResultStatus: { Succeeded: 'succeeded', Failed: 'failed' },
    DevicePermissionType: { microphone: host === 'Outlook' ? 1 : 'microphone' },
    devicePermission: { requestPermissions, requestPermissionsAsync },
    context: {
      platform,
      host,
      mailbox:
        outlookClient === null
          ? undefined
          : { diagnostics: { hostName: outlookClient } },
      requirements: {
        isSetSupported: (set: string, version: string) =>
          supportsDevicePermission &&
          set === 'DevicePermissionService' &&
          version === '1.1',
      },
    },
  });
}

describe('Office microphone acquisition', () => {
  let acquireMicrophone: ReturnType<typeof createOfficeMicrophoneAcquirer>;

  beforeEach(() => {
    stubOffice();
    acquireMicrophone = createOfficeMicrophoneAcquirer();
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it('sends the microphone value Excel web exports and defers capture until reload on first grant', async () => {
    requestPermissions.mockImplementation((permissions) => {
      if (permissions.map(String).join(',') !== 'microphone') {
        return Promise.reject(
          new Error(`Invalid permission requested: ${permissions.join(',')}`),
        );
      }
      return Promise.resolve(true);
    });
    const signal = new AbortController().signal;

    await expect(acquireMicrophone(signal, reloadCopy)).resolves.toBeNull();
    expect(requestPermissions).toHaveBeenCalledWith(['microphone']);
    const [message, options] = vi.mocked(toast.info).mock.calls[0];
    expect(message).toBe(reloadCopy.message);
    expect(options?.duration).toBe(Infinity);
    expect(options?.action).toEqual(
      expect.objectContaining({ label: reloadCopy.label }),
    );
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it.each([
    ['OfficeOnline', 'OutlookWebApp'],
    ['PC', 'newOutlookWindows'],
  ])('uses the callback consent API on %s for %s', async (platform, client) => {
    stubOffice(platform, true, 'Outlook', client);
    requestPermissionsAsync.mockImplementation((_, callback) =>
      callback({ status: Office.AsyncResultStatus.Succeeded, value: true }),
    );
    await expect(
      acquireMicrophone(new AbortController().signal, reloadCopy),
    ).resolves.toBeNull();
    expect(requestPermissionsAsync).toHaveBeenCalledWith(
      [1],
      expect.any(Function),
    );
    expect(requestPermissions).not.toHaveBeenCalled();
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it('resumes capture after Outlook reports that the first grant is already applied', async () => {
    stubOffice('OfficeOnline', true, 'Outlook');
    requestPermissionsAsync.mockImplementation((_, callback) =>
      callback({ status: Office.AsyncResultStatus.Succeeded, value: false }),
    );
    await expect(
      acquireMicrophone(new AbortController().signal, reloadCopy),
    ).resolves.toBe(stream);
    expect(toast.info).not.toHaveBeenCalled();
  });

  it('surfaces an Outlook refusal without trying to open the browser microphone', async () => {
    stubOffice('OfficeOnline', true, 'Outlook');
    requestPermissionsAsync.mockImplementation((_, callback) =>
      callback({ status: Office.AsyncResultStatus.Failed, value: false }),
    );
    await expect(
      acquireMicrophone(new AbortController().signal, reloadCopy),
    ).rejects.toMatchObject({ name: 'NotAllowedError' });
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(toast.info).not.toHaveBeenCalled();
  });

  it('falls back to browser capture when Outlook mailbox metadata is unavailable', async () => {
    stubOffice('OfficeOnline', true, 'Outlook', null);

    await expect(
      acquireMicrophone(new AbortController().signal, reloadCopy),
    ).resolves.toBe(stream);
    expect(requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it.each(['Mac', 'PC'])(
    'uses direct capture in classic Outlook on %s',
    async (platform) => {
      stubOffice(platform, true, 'Outlook', 'Outlook');
      await expect(
        acquireMicrophone(new AbortController().signal, reloadCopy),
      ).resolves.toBe(stream);
      expect(requestPermissionsAsync).not.toHaveBeenCalled();
    },
  );

  it('opens the microphone when Office already applied the grant', async () => {
    requestPermissions.mockResolvedValue(false);
    const signal = new AbortController().signal;

    await expect(acquireMicrophone(signal, reloadCopy)).resolves.toBe(stream);
    expect(getUserMedia).toHaveBeenCalledWith({ audio: true });
    expect(toast.info).not.toHaveBeenCalled();
  });

  it.each(['Excel', 'Outlook'])(
    'lets %s request consent when the frame blocks capture and the requirement set is missing',
    async (host) => {
      stubOffice('OfficeOnline', false, host);
      vi.stubGlobal('document', {
        featurePolicy: {
          allowsFeature: (feature: string) => feature !== 'microphone',
        },
      });
      const blockedCapture = vi
        .fn()
        .mockRejectedValue(
          new DOMException(
            'The frame does not allow microphones',
            'NotAllowedError',
          ),
        );
      vi.stubGlobal('navigator', {
        mediaDevices: { getUserMedia: blockedCapture },
      });
      requestPermissions.mockResolvedValue(true);
      requestPermissionsAsync.mockImplementation((_, callback) =>
        callback({ status: Office.AsyncResultStatus.Succeeded, value: true }),
      );

      await expect(
        acquireMicrophone(new AbortController().signal, reloadCopy),
      ).resolves.toBeNull();
      expect(toast.info).toHaveBeenCalledOnce();
      expect(blockedCapture).not.toHaveBeenCalled();
    },
  );

  it('does not open the microphone when Office refuses consent', async () => {
    requestPermissions.mockRejectedValue(
      new Error('User denied the permission request'),
    );
    const signal = new AbortController().signal;

    await expect(acquireMicrophone(signal, reloadCopy)).rejects.toMatchObject({
      name: 'NotAllowedError',
    });
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(toast.info).not.toHaveBeenCalled();
  });

  it('explains that dictation is unavailable instead of reporting a denial when Office web fails the consent request', async () => {
    requestPermissions.mockRejectedValue(
      Object.assign(new Error('An internal error has occurred.'), {
        name: 'RichApi.Error',
        code: 'GeneralException',
      }),
    );

    await expect(
      acquireMicrophone(new AbortController().signal, reloadCopy),
    ).resolves.toBeNull();
    expect(toast.error).toHaveBeenCalledWith(
      reloadCopy.unavailable,
      expect.anything(),
    );
    expect(toast.info).not.toHaveBeenCalled();
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it('uses browser capture if the host reports support but exposes no consent API', async () => {
    vi.stubGlobal('Office', { ...Office, devicePermission: undefined });

    await expect(
      acquireMicrophone(new AbortController().signal, reloadCopy),
    ).resolves.toBe(stream);
    expect(toast.info).not.toHaveBeenCalled();
  });

  it.each([true, false])(
    'ignores a grant after cancellation (reload: %s)',
    async (requiresReload) => {
      const consent = Promise.resolve(requiresReload);
      requestPermissions.mockReturnValue(consent);
      const controller = new AbortController();
      const result = acquireMicrophone(controller.signal, reloadCopy);
      controller.abort();

      await expect(result).resolves.toBeNull();
      expect(getUserMedia).not.toHaveBeenCalled();
      expect(toast.info).not.toHaveBeenCalled();
    },
  );

  it('offers reload on the next attempt when the grant completed after navigation', async () => {
    requestPermissions.mockResolvedValueOnce(true).mockResolvedValue(false);
    const previousView = new AbortController();
    const result = acquireMicrophone(previousView.signal, reloadCopy);
    previousView.abort();
    await result;

    const signal = new AbortController().signal;
    await expect(acquireMicrophone(signal, reloadCopy)).resolves.toBeNull();
    expect(toast.info).toHaveBeenCalledOnce();
    expect(requestPermissions).toHaveBeenCalledOnce();
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it.each([
    ['Mac', true],
    ['PC', true],
    ['OfficeOnline', false],
  ] as const)(
    'uses browser capture when Office consent is unavailable (%s, %s)',
    async (platform, supportsDevicePermission) => {
      stubOffice(platform, supportsDevicePermission);
      const signal = new AbortController().signal;

      await expect(acquireMicrophone(signal, reloadCopy)).resolves.toBe(stream);
      expect(requestPermissions).not.toHaveBeenCalled();
      expect(toast.info).not.toHaveBeenCalled();
    },
  );
});
