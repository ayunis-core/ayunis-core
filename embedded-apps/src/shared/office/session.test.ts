import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createOfficeAddinSession,
  OfficeAddinSessionExpiredError,
} from '@/shared/office/session';

const REFRESH_TOKEN_KEY = 'ayunis.test.refreshToken';
const user = {
  id: 'user-1',
  name: 'Sachbearbeitung',
  email: 's@stadt.example',
};

function json(status: number, body: object = {}): Response {
  return new Response(JSON.stringify(body), { status });
}

function tokens(n: number) {
  return {
    accessToken: `access-${n}`,
    refreshToken: `refresh-${n}`,
    expiresIn: 3600,
  };
}

function createSession(baseUrl = '/api') {
  return createOfficeAddinSession({
    baseUrl,
    refreshTokenKey: REFRESH_TOKEN_KEY,
  });
}

describe('createOfficeAddinSession', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it('changes generation when a same-user session is replaced', async () => {
    fetchMock
      .mockResolvedValueOnce(json(200, user))
      .mockResolvedValueOnce(json(200))
      .mockResolvedValueOnce(json(200, user));
    const session = createSession();
    const initial = session.generation;

    await session.signIn(tokens(1));
    const firstSignIn = session.generation;
    await session.signOut();
    await session.signIn(tokens(2));

    expect(firstSignIn).toBeGreaterThan(initial);
    expect(session.generation).toBeGreaterThan(firstSignIn);
  });

  it('refreshes an expired access token once and keeps the user signed in', async () => {
    fetchMock
      .mockResolvedValueOnce(json(401))
      .mockResolvedValueOnce(json(200, tokens(2)))
      .mockResolvedValueOnce(json(200, user));
    const session = createSession();

    await expect(session.signIn(tokens(1))).resolves.toEqual(user);

    const [, refresh, retry] = fetchMock.mock.calls;
    expect(refresh[1]?.body).toBe(
      JSON.stringify({ refreshToken: 'refresh-1' }),
    );
    expect(new Headers(retry[1]?.headers).get('Authorization')).toBe(
      'Bearer access-2',
    );
    expect(window.localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-2');
  });

  it('expires when a generated API request stays unauthorized after refresh', async () => {
    fetchMock
      .mockResolvedValueOnce(json(200, user))
      .mockResolvedValueOnce(json(401))
      .mockResolvedValueOnce(json(200, tokens(2)))
      .mockResolvedValueOnce(json(401));
    const session = createSession('http://localhost/api');
    const onEnd = vi.fn();
    session.onEnd(onEnd);
    await session.signIn(tokens(1));

    await expect(
      session.transport.axios.get('/threads'),
    ).rejects.toBeInstanceOf(OfficeAddinSessionExpiredError);

    expect(onEnd).toHaveBeenCalledWith('expired');
    expect(window.localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull();
  });

  it('keeps a caller header passed as a Headers instance', async () => {
    fetchMock
      .mockResolvedValueOnce(json(200, tokens(1)))
      .mockResolvedValueOnce(json(200, user))
      .mockResolvedValueOnce(json(200, {}));
    const session = createSession();
    await session.signIn(tokens(1));

    await session.transport.fetch('/threads', {
      headers: new Headers({ 'Content-Type': 'application/json' }),
    });

    const sent = new Headers(fetchMock.mock.calls.at(-1)?.[1]?.headers);
    expect(sent.get('Content-Type')).toBe('application/json');
    expect(sent.get('Authorization')).toBe('Bearer access-1');
  });

  it('refreshes once for concurrent 401s, so the rotated token is never replayed', async () => {
    const session = createSession();
    fetchMock.mockResolvedValueOnce(json(200, user));
    await session.signIn(tokens(1));
    fetchMock.mockImplementation((_url, init) => {
      if (init?.body) return Promise.resolve(json(200, tokens(2)));
      const auth = new Headers(init?.headers).get('Authorization');
      return Promise.resolve(json(auth === 'Bearer access-2' ? 200 : 401));
    });

    const responses = await Promise.all([
      session.transport.fetch('/threads'),
      session.transport.fetch('/models/default-selection'),
    ]);

    expect(responses.map((response) => response.status)).toEqual([200, 200]);
    const refreshes = fetchMock.mock.calls.filter(([url]) =>
      (url as string).endsWith('/auth/refresh'),
    );
    expect(refreshes).toHaveLength(1);
  });

  it('forgets the stored session when the refresh token is rejected', async () => {
    window.localStorage.setItem(REFRESH_TOKEN_KEY, 'revoked');
    fetchMock.mockResolvedValueOnce(json(401));

    await expect(createSession().restore()).rejects.toBeInstanceOf(
      OfficeAddinSessionExpiredError,
    );
    expect(window.localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull();
  });

  it('tells its listeners when the session ends and why', async () => {
    const ended = vi.fn();
    fetchMock.mockResolvedValueOnce(json(401)).mockResolvedValueOnce(json(401));
    const session = createSession();
    session.onEnd(ended);

    await expect(session.signIn(tokens(1))).rejects.toBeInstanceOf(
      OfficeAddinSessionExpiredError,
    );
    expect(ended).toHaveBeenLastCalledWith('expired');

    fetchMock
      .mockResolvedValueOnce(json(200, user))
      .mockResolvedValueOnce(json(200));
    await session.signIn(tokens(2));
    await session.signOut();
    expect(ended).toHaveBeenLastCalledWith('signedOut');
    expect(ended).toHaveBeenCalledTimes(2);
  });

  it('ends the session when the stored token is gone at the next refresh', async () => {
    const ended = vi.fn();
    fetchMock
      .mockResolvedValueOnce(json(200, user))
      .mockResolvedValueOnce(json(401));
    const session = createSession();
    session.onEnd(ended);
    await session.signIn(tokens(1));

    window.localStorage.removeItem(REFRESH_TOKEN_KEY);
    await expect(session.transport.fetch('/threads')).rejects.toBeInstanceOf(
      OfficeAddinSessionExpiredError,
    );

    expect(ended).toHaveBeenCalledWith('expired');
  });

  it('reports no expiry for a request that fails after the user signed out', async () => {
    const ended = vi.fn();
    fetchMock.mockResolvedValueOnce(json(200, user));
    const session = createSession();
    session.onEnd(ended);
    await session.signIn(tokens(1));

    let answer: ((response: Response) => void) | undefined;
    fetchMock.mockReturnValueOnce(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    const inFlight = session.transport.fetch('/threads');
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    fetchMock.mockResolvedValueOnce(json(200));
    await session.signOut();
    answer?.(json(401));

    await expect(inFlight).rejects.toBeInstanceOf(
      OfficeAddinSessionExpiredError,
    );
    expect(ended.mock.calls).toEqual([['signedOut']]);
  });

  it('reports only the sign-out when a request fails while signing out', async () => {
    const ended = vi.fn();
    fetchMock.mockResolvedValueOnce(json(200, user));
    const session = createSession();
    session.onEnd(ended);
    await session.signIn(tokens(1));

    let finishLogout: ((response: Response) => void) | undefined;
    fetchMock.mockImplementation((input) => {
      const url = input instanceof Request ? input.url : String(input);
      if (url.endsWith('/auth/logout')) {
        return new Promise((resolve) => {
          finishLogout = resolve;
        });
      }
      return Promise.resolve(json(401));
    });
    const signingOut = session.signOut();
    await expect(session.transport.fetch('/threads')).rejects.toBeInstanceOf(
      OfficeAddinSessionExpiredError,
    );
    finishLogout?.(json(200));
    await signingOut;

    expect(ended.mock.calls).toEqual([['signedOut']]);
  });

  it('does not retry a request from an earlier sign-in with the current account', async () => {
    fetchMock.mockResolvedValueOnce(json(200, user));
    const session = createSession();
    await session.signIn(tokens(1));

    let answer: ((response: Response) => void) | undefined;
    fetchMock.mockReturnValueOnce(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    const earlier = session.transport.fetch('/threads');
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    fetchMock
      .mockResolvedValueOnce(json(200))
      .mockResolvedValueOnce(json(200, user));
    await session.signOut();
    await session.signIn(tokens(2));
    answer?.(json(401));

    await expect(earlier).rejects.toBeInstanceOf(
      OfficeAddinSessionExpiredError,
    );
    const retriedAs = fetchMock.mock.calls
      .filter(([url]) => (url as string).endsWith('/threads'))
      .map(([, init]) => new Headers(init?.headers).get('Authorization'));
    expect(retriedAs).toEqual(['Bearer access-1']);
  });

  it.each([
    ['succeeds', () => json(200, tokens(3))],
    ['is rejected', () => json(401)],
  ])(
    'keeps the next account signed in when a refresh of the earlier one %s afterwards',
    async (_outcome, refreshAnswer) => {
      let answerRefresh: ((response: Response) => void) | undefined;
      let rejectFirst = true;
      fetchMock.mockImplementation((url) => {
        const path = url as string;
        if (path.endsWith('/auth/refresh')) {
          return new Promise((resolve) => {
            answerRefresh = resolve;
          });
        }
        if (path.endsWith('/threads') && rejectFirst) {
          rejectFirst = false;
          return Promise.resolve(json(401));
        }
        return Promise.resolve(json(200, user));
      });
      const session = createSession();
      const ends: string[] = [];
      session.onEnd((reason) => ends.push(reason));
      await session.signIn(tokens(1));
      const earlier = session.transport.fetch('/threads');
      await vi.waitFor(() => expect(answerRefresh).toBeDefined());

      await session.signOut();
      await session.signIn(tokens(2));
      answerRefresh?.(refreshAnswer());
      await expect(earlier).rejects.toBeInstanceOf(
        OfficeAddinSessionExpiredError,
      );
      await session.transport.fetch('/threads');

      expect(ends).toEqual(['signedOut']);
      expect(window.localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-2');
      const sentAs = new Headers(fetchMock.mock.calls.at(-1)?.[1]?.headers);
      expect(sentAs.get('Authorization')).toBe('Bearer access-2');
    },
  );

  it('keeps the stored session when the backend cannot be reached', async () => {
    window.localStorage.setItem(REFRESH_TOKEN_KEY, 'refresh-1');
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(createSession().restore()).rejects.toBeInstanceOf(TypeError);
    expect(window.localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-1');
  });

  it.each([429, 503])(
    'keeps the stored session when the refresh answers %i',
    async (status) => {
      window.localStorage.setItem(REFRESH_TOKEN_KEY, 'refresh-1');
      fetchMock.mockResolvedValueOnce(json(status));

      const restored = createSession().restore();

      await expect(restored).rejects.toThrow();
      await expect(restored).rejects.not.toBeInstanceOf(
        OfficeAddinSessionExpiredError,
      );
      expect(window.localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-1');
    },
  );

  describe('when the browser blocks storage in the pane iframe', () => {
    const blocked = new DOMException('Access is denied', 'SecurityError');
    const realStorage = window.localStorage;

    beforeEach(() => {
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        get() {
          throw blocked;
        },
      });
    });

    afterEach(() => {
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        value: realStorage,
      });
    });

    it('treats the pane as never signed in', async () => {
      await expect(createSession().restore()).resolves.toBeNull();
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('signs in and refreshes from the token kept in memory', async () => {
      fetchMock
        .mockResolvedValueOnce(json(401))
        .mockResolvedValueOnce(json(200, tokens(2)))
        .mockResolvedValueOnce(json(200, user));

      await expect(createSession().signIn(tokens(1))).resolves.toEqual(user);

      const [, refresh] = fetchMock.mock.calls;
      expect(refresh[1]?.body).toBe(
        JSON.stringify({ refreshToken: 'refresh-1' }),
      );
    });

    it('signs out and revokes the token kept in memory', async () => {
      fetchMock
        .mockResolvedValueOnce(json(200, user))
        .mockResolvedValueOnce(json(200));
      const session = createSession();
      await session.signIn(tokens(1));

      await expect(session.signOut()).resolves.toBeUndefined();

      const [, logout] = fetchMock.mock.calls;
      expect(logout[0]).toBe('/api/auth/logout');
      expect(logout[1]?.body).toBe(
        JSON.stringify({ refreshToken: 'refresh-1' }),
      );
    });
  });
});

describe('local disposal', () => {
  it('keeps rotated refresh credentials for remount without reviving the disposed session', async () => {
    localStorage.setItem('dispose-refresh', 'saved-refresh');
    let complete!: (response: Response) => void;
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            complete = resolve;
          }),
      ),
    );
    const session = createOfficeAddinSession({
      baseUrl: '/api',
      refreshTokenKey: 'dispose-refresh',
    });
    const pending = session.restore();
    session.dispose();
    complete(
      new Response(
        JSON.stringify({
          accessToken: 'stale-access',
          refreshToken: 'stale-refresh',
        }),
        { status: 200 },
      ),
    );
    await expect(pending).rejects.toThrow();
    expect(localStorage.getItem('dispose-refresh')).toBe('stale-refresh');
    const remountFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(json(200, tokens(2)))
      .mockResolvedValueOnce(json(200, user));
    vi.stubGlobal('fetch', remountFetch);
    const remounted = createOfficeAddinSession({
      baseUrl: '/api',
      refreshTokenKey: 'dispose-refresh',
    });
    await expect(remounted.restore()).resolves.toEqual(user);
    expect(remountFetch.mock.calls[0][1]?.body).toBe(
      JSON.stringify({ refreshToken: 'stale-refresh' }),
    );
    await expect(session.restore()).rejects.toThrow();
  });
});

it('persists rotation without restoring disposed state when a refresh body is pending', async () => {
  localStorage.setItem('body-refresh', 'saved-refresh');
  let complete!: (tokens: object) => void;
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      status: 200,
      ok: true,
      json: () =>
        new Promise<object>((resolve) => {
          complete = resolve;
        }),
    })),
  );
  const session = createOfficeAddinSession({
    baseUrl: '/api',
    refreshTokenKey: 'body-refresh',
  });
  const pending = session.restore();
  await Promise.resolve();
  session.dispose();
  complete({ accessToken: 'stale-access', refreshToken: 'stale-refresh' });
  await expect(pending).rejects.toThrow();
  expect(localStorage.getItem('body-refresh')).toBe('stale-refresh');
  await expect(session.restore()).rejects.toThrow('disposed');
});

it('keeps a newer session token when an old retry is rejected after disposal', async () => {
  const key = 'retry-disposal';
  let rejectRetry!: (response: Response) => void;
  const send = vi
    .fn()
    .mockResolvedValueOnce(new Response(JSON.stringify(user), { status: 200 }))
    .mockResolvedValueOnce(new Response('', { status: 401 }))
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          accessToken: 'retry-access',
          refreshToken: 'retry-refresh',
        }),
        { status: 200 },
      ),
    )
    .mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          rejectRetry = resolve;
        }),
    );
  vi.stubGlobal('fetch', send);
  const session = createOfficeAddinSession({
    baseUrl: '/api',
    refreshTokenKey: key,
  });
  await session.signIn({
    accessToken: 'old-access',
    refreshToken: 'old-refresh',
    expiresIn: 3600,
  });
  const pending = session.transport.fetch('/private');
  await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(4));
  session.dispose();
  localStorage.setItem(key, 'new-principal-refresh');
  rejectRetry(new Response('', { status: 401 }));
  await expect(pending).rejects.toThrow();
  expect(localStorage.getItem(key)).toBe('new-principal-refresh');
});

it('refuses sign-out through a disposed session without revoking a newer session', async () => {
  const send = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }));
  vi.stubGlobal('fetch', send);
  const session = createOfficeAddinSession({
    baseUrl: '/api',
    refreshTokenKey: 'stale-signout',
  });
  session.dispose();
  localStorage.setItem('stale-signout', 'new-principal-refresh');
  await expect(session.signOut()).rejects.toThrow('disposed');
  expect(localStorage.getItem('stale-signout')).toBe('new-principal-refresh');
  expect(send).not.toHaveBeenCalled();
});

it.each([null, 'new-principal-refresh'])(
  'does not overwrite replacement credentials %s with a disposed refresh response',
  async (replacement) => {
    const key = 'disposed-rotation-replacement';
    localStorage.setItem(key, 'old-refresh');
    let complete!: (body: object) => void;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        status: 200,
        ok: true,
        json: () =>
          new Promise<object>((resolve) => {
            complete = resolve;
          }),
      })),
    );
    const session = createOfficeAddinSession({
      baseUrl: '/api',
      refreshTokenKey: key,
    });
    const pending = session.restore();
    await Promise.resolve();
    session.dispose();
    if (replacement) localStorage.setItem(key, replacement);
    else localStorage.removeItem(key);
    complete({
      accessToken: 'old-rotated-access',
      refreshToken: 'old-rotated-refresh',
    });
    await expect(pending).rejects.toThrow();
    expect(localStorage.getItem(key)).toBe(replacement);
    await expect(session.restore()).rejects.toThrow('disposed');
  },
);
