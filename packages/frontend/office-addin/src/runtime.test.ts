import type { i18n } from 'i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SessionHandoffRequestDtoClient } from '@ayunis/api-client/schemas';
import type { ApiTransport } from '@ayunis/api-client/transport';
import type { OfficeAddinSession } from './session';
import type { OpenOfficeSignInDialog } from './sign-in-dialog';

const fakes = vi.hoisted(() => ({
  applyLanguage: vi.fn(),
  configureTransport: vi.fn(),
  createSession: vi.fn(),
  createSignInDialog: vi.fn(),
  displayLanguage: vi.fn(),
  officeAvailable: vi.fn(),
  officeReady: vi.fn(),
}));

vi.mock('@ayunis/api-client/transport', () => ({
  configureApiTransport: fakes.configureTransport,
}));
vi.mock('./language', () => ({
  applyOfficeAddinLanguage: fakes.applyLanguage,
}));
vi.mock('./office', () => ({
  officeDialogAvailable: fakes.officeAvailable,
  officeDisplayLanguage: fakes.displayLanguage,
  officeReady: fakes.officeReady,
}));
vi.mock('./session', () => ({
  createOfficeAddinSession: fakes.createSession,
}));
vi.mock('./sign-in-dialog', () => ({
  createOfficeSignInDialog: fakes.createSignInDialog,
}));

import { createOfficeAddinRuntime } from './runtime';

const { outlook: outlookClient, excel: excelClient } =
  SessionHandoffRequestDtoClient;

function createSession(name: string): OfficeAddinSession {
  return {
    transport: { name } as unknown as ApiTransport,
  } as OfficeAddinSession;
}

describe('createOfficeAddinRuntime', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fakes.displayLanguage.mockReturnValue('en-US');
    fakes.officeReady.mockResolvedValue(undefined);
    fakes.officeAvailable.mockResolvedValue(true);
    fakes.createSignInDialog.mockImplementation(
      () => (() => () => undefined) as OpenOfficeSignInDialog,
    );
  });

  it('keeps host runtime configuration isolated', () => {
    const outlookSession = createSession('outlook');
    const excelSession = createSession('excel');
    fakes.createSession
      .mockReturnValueOnce(outlookSession)
      .mockReturnValueOnce(excelSession);
    const createI18n = vi.fn(() => ({ language: 'en' }) as i18n);

    const outlook = createOfficeAddinRuntime({
      apiBaseUrl: '/api',
      client: outlookClient,
      loginPath: '/outlook/login',
      refreshTokenKey: 'ayunis.outlook.refresh-token',
      createI18n,
    });
    const excel = createOfficeAddinRuntime({
      apiBaseUrl: '/api',
      client: excelClient,
      loginPath: '/excel/login',
      refreshTokenKey: 'ayunis.excel.refresh-token',
      createI18n,
    });

    expect(fakes.createSession.mock.calls).toEqual([
      [{ baseUrl: '/api', refreshTokenKey: 'ayunis.outlook.refresh-token' }],
      [{ baseUrl: '/api', refreshTokenKey: 'ayunis.excel.refresh-token' }],
    ]);
    expect(fakes.createSignInDialog.mock.calls).toEqual([
      [{ client: outlookClient, loginPath: '/outlook/login' }],
      [{ client: excelClient, loginPath: '/excel/login' }],
    ]);
    expect(fakes.configureTransport.mock.calls).toEqual([
      [outlookSession.transport],
      [excelSession.transport],
    ]);
    expect(outlook.session).toBe(outlookSession);
    expect(excel.session).toBe(excelSession);
    expect(outlook.officeAvailable).toBe(fakes.officeAvailable);
  });

  it('uses the browser language immediately and synchronizes after Office is ready', async () => {
    const session = createSession('outlook');
    const instance = { language: 'en' } as i18n;
    const createI18n = vi.fn(() => instance);
    fakes.createSession.mockReturnValue(session);
    fakes.displayLanguage
      .mockReturnValueOnce('en-US')
      .mockReturnValueOnce('de-DE');

    const runtime = createOfficeAddinRuntime({
      apiBaseUrl: '/api',
      client: outlookClient,
      loginPath: '/outlook/login',
      refreshTokenKey: 'ayunis.outlook.refresh-token',
      createI18n,
    });
    await vi.waitFor(() => expect(fakes.applyLanguage).toHaveBeenCalled());

    expect(createI18n).toHaveBeenCalledWith('en-US');
    expect(fakes.officeReady).toHaveBeenCalledOnce();
    expect(fakes.applyLanguage).toHaveBeenCalledWith(instance, 'de-DE');
    expect(runtime.i18n).toBe(instance);
  });
});
