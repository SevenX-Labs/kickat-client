import { beforeEach, describe, expect, it, vi } from 'vitest';

const storage = new Map<string, string>();
const fetchMock = vi.fn();

const respond = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status });
const authHeader = (call: number) => fetchMock.mock.calls[call][1].headers.Authorization;

async function loadApi() {
  vi.resetModules();
  return import('./api');
}

describe('access token handling', () => {
  beforeEach(() => {
    storage.clear();
    fetchMock.mockReset().mockImplementation(async () => respond(200, {}));
    vi.stubGlobal('window', {});
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    });
  });

  it('never writes the token to storage', async () => {
    const { setAccessToken, getAccessToken } = await loadApi();
    setAccessToken('secret-jwt');
    expect(getAccessToken()).toBe('secret-jwt');
    expect([...storage.values()]).not.toContain('secret-jwt');
  });

  it('purges a token left behind by an older build', async () => {
    storage.set('kickat_access_token', 'old-jwt');
    await loadApi();
    expect([...storage.values()]).not.toContain('old-jwt');
  });

  it('does not delay guests', async () => {
    const { api } = await loadApi();
    await api('/products');
    expect(authHeader(0)).toBeUndefined();
  });

  it('holds requests until a returning customer session is restored', async () => {
    storage.set('kickat_has_session', '1');
    const { api, setAccessToken, markAuthReady } = await loadApi();

    const pending = api('/products');
    await Promise.resolve();
    expect(fetchMock).not.toHaveBeenCalled();

    setAccessToken('restored');
    markAuthReady();
    await pending;
    expect(authHeader(0)).toBe('Bearer restored');
  });

  it('lets the session restore itself through', async () => {
    storage.set('kickat_has_session', '1');
    const { api } = await loadApi();
    await api('/auth/refresh', { method: 'POST' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retries with the restored token instead of refreshing twice', async () => {
    fetchMock.mockImplementationOnce(async () => respond(401, {}));
    const { api, setAccessToken, markAuthReady } = await loadApi();

    const pending = api('/orders');
    setTimeout(() => {
      setAccessToken('restored');
      markAuthReady();
    }, 0);
    await pending;

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(authHeader(1)).toBe('Bearer restored');
  });

  it('never throws raw server or browser text', async () => {
    const { api } = await loadApi();

    fetchMock.mockImplementation(async () => respond(401, { message: 'Missing, invalid, or reused refresh token' }));
    await expect(api('/auth/refresh', { method: 'POST' })).rejects.toMatchObject({
      status: 401,
      message: 'Your session has expired. Please sign in again.',
    });

    fetchMock.mockImplementation(async () => new Response('<html>Bad gateway</html>', { status: 502 }));
    await expect(api('/products')).rejects.toMatchObject({
      status: 502,
      message: 'Something went wrong on our end. Please try again in a moment.',
    });

    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    const error = await api('/products').catch((err) => err);
    expect(error.message).toBe('Unable to connect right now. Please check your internet and try again.');
    // AuthContext keeps the session when there is no status
    expect(error.status).toBeUndefined();
  });

  it('reports an expired session when the refresh is refused', async () => {
    fetchMock.mockImplementation(async () => respond(401, { message: 'Unauthorized' }));
    const { api, markAuthReady } = await loadApi();
    markAuthReady();
    await expect(api('/orders')).rejects.toMatchObject({
      status: 401,
      message: 'Your session has expired. Please sign in again.',
    });
  });
});
