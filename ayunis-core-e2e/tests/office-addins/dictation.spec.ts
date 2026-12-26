import type { Page } from '@playwright/test';
import { login } from '../../src/clients/api/auth.client';
import { handOffSession } from '../../src/clients/api/session-tokens.client';
import { stubOfficeHost } from '../../src/clients/office-host-stub';
import { config } from '../../src/config';
import { expect, test } from '../../src/fixtures/test';

const officeHosts = [
  { client: 'excel', host: 'Excel' },
  { client: 'outlook', host: 'Outlook' },
] as const;

type OfficeHost = (typeof officeHosts)[number]['host'];

// Model the Office grant becoming effective only when the pane is reloaded.
async function stubOfficeMicrophoneConsent(page: Page, host: OfficeHost) {
  await stubOfficeHost(page, { host });
  await page.addInitScript((host) => {
    const grantKey = 'test.officeMicrophoneGranted';
    const grantedAtLoad = sessionStorage.getItem(grantKey) === 'true';
    navigator.mediaDevices.getUserMedia = async () => {
      if (!grantedAtLoad) {
        throw new DOMException(
          'Office did not allow the device',
          'NotAllowedError',
        );
      }
      const audio = new AudioContext();
      const destination = audio.createMediaStreamDestination();
      const tone = audio.createOscillator();
      tone.connect(destination);
      tone.start();
      await audio.resume();
      return destination.stream;
    };

    type PermissionId = string | number;
    let office: {
      HostType?: { Excel: 'Excel'; Outlook: 'Outlook' };
      PlatformType?: { OfficeOnline: string };
      DevicePermissionType?: { microphone: PermissionId };
      devicePermission?: {
        requestPermissions?: (permissions: PermissionId[]) => Promise<boolean>;
        requestPermissionsAsync?: (
          permissions: PermissionId[],
          callback: (result: { status: 'succeeded'; value: boolean }) => void,
        ) => void;
      };
      context: {
        platform?: string;
        mailbox: { diagnostics: { hostName: string } };
      };
    };
    Object.defineProperty(window, 'Office', {
      get: () => office,
      set: (value: typeof office) => {
        office = value;
        value.HostType = { Excel: 'Excel', Outlook: 'Outlook' };
        value.PlatformType = { OfficeOnline: 'OfficeOnline' };
        value.context.platform = 'OfficeOnline';
        value.DevicePermissionType = {
          microphone: host === 'Outlook' ? 1 : 'microphone',
        };
        const grantMicrophone = (permissions: PermissionId[]) => {
          const microphone = value.DevicePermissionType?.microphone;
          if (permissions.length !== 1 || permissions[0] !== microphone) {
            throw new Error('Expected only microphone');
          }
          const previouslyGranted = sessionStorage.getItem(grantKey) === 'true';
          sessionStorage.setItem(grantKey, 'true');
          return !previouslyGranted;
        };
        if (host === 'Outlook') {
          value.context.mailbox.diagnostics = { hostName: 'OutlookWebApp' };
          value.devicePermission = {
            requestPermissionsAsync(permissions, callback) {
              callback({
                status: 'succeeded',
                value: grantMicrophone(permissions),
              });
            },
          };
        } else {
          value.devicePermission = {
            async requestPermissions(permissions) {
              return grantMicrophone(permissions);
            },
          };
        }
      },
    });
  }, host);
}

test.use({ storageState: { cookies: [], origins: [] } });

for (const { client, host } of officeHosts) {
  test(`enables ${host} dictation after Office consent and a user-initiated reload`, async ({
    page,
    org,
    publicApi,
  }) => {
    const taskPaneUrl = new URL(`/${client}/taskpane.html`, config.apiURL);
    await login(publicApi, org.admin.email, org.admin.password);
    const { refreshToken } = await handOffSession(publicApi, client);
    await page.addInitScript(
      ({ origin, key, token }) => {
        if (location.origin === origin && !localStorage.getItem(key)) {
          localStorage.setItem(key, token);
        }
      },
      {
        origin: taskPaneUrl.origin,
        key: `ayunis.${client}.refreshToken`,
        token: refreshToken,
      },
    );
    await stubOfficeMicrophoneConsent(page, host);
    await page.route(
      taskPaneUrl.href,
      async (route) => {
        const response = await route.fetch();
        await route.fulfill({
          response,
          headers: {
            ...response.headers(),
            'permissions-policy': 'microphone=()',
          },
        });
      },
      { times: 1 },
    );
    await page.route('**/api/feature-toggles', async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        json: { ...(await response.json()), voiceEnabled: true },
      });
    });
    await page.route('**/api/transcriptions', async (route) => {
      expect(route.request().method()).toBe('POST');
      const contentType = await route.request().headerValue('content-type');
      expect(contentType).toContain('multipart/form-data');
      await route.fulfill({ json: { text: `Recorded in ${host}` } });
    });
    await page.setViewportSize({ width: 360, height: 720 });
    await page.goto(taskPaneUrl.href);
    const input = page.getByTestId('chat-input').getByRole('textbox');
    const microphone = page.getByTestId('chat-input-microphone');
    const reload = page.getByRole('button', { name: 'Reload add-in' });
    await input.fill('Keep this draft until I choose to reload');
    await microphone.click();
    await expect(reload).toBeInViewport();
    await page.getByRole('button', { name: 'Close toast' }).click();
    await expect(reload).toBeHidden();
    await microphone.click();
    await expect(reload).toBeInViewport();
    await expect(input).toHaveValue('Keep this draft until I choose to reload');
    await Promise.all([page.waitForEvent('load'), reload.click()]);

    await microphone.click();
    await expect(microphone).toHaveAttribute(
      'aria-label',
      'Recording... Click to stop',
    );
    const started = Date.now();
    // The recorder intentionally discards audio shorter than one second.
    await expect.poll(() => Date.now() - started).toBeGreaterThan(1100);
    await microphone.click();
    await expect(input).toHaveValue(`Recorded in ${host}`);
  });
}
