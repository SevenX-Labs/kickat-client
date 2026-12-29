import { CONFIG } from '../constants/config';
import { createApiError, ERROR_MESSAGES } from '../lib/errors';

interface FetchOptions extends RequestInit {
  data?: Record<string, unknown>;
}

let accessTokenInMemory: string | null = null;
let isRefreshing = false;
let failedQueue: Array<{ resolve: (token: string) => void; reject: (err: any) => void }> = [];
let onUnauthenticatedHandler: (() => void) | null = null;

// Older builds kept the access token itself here, where any XSS could read it.
const LEGACY_TOKEN_KEY = 'kickat_access_token';
// Not a credential: only records that a session probably exists, so requests know
// to wait for the token to be restored instead of going out as a guest.
const SESSION_HINT_KEY = 'kickat_has_session';

let resolveAuthReady: () => void = () => {};
const authReady = new Promise<void>((resolve) => {
  resolveAuthReady = resolve;
});

if (typeof window !== 'undefined') {
  try {
    if (localStorage.getItem(LEGACY_TOKEN_KEY)) {
      localStorage.setItem(SESSION_HINT_KEY, '1');
      localStorage.removeItem(LEGACY_TOKEN_KEY);
    }
  } catch {
    // Storage can be blocked; the refresh cookie still restores the session.
  }
}

/** The access token lives in memory only; a page load restores it via the HttpOnly refresh cookie. */
export function getAccessToken(): string | null {
  return accessTokenInMemory;
}

export function setAccessToken(token: string | null): void {
  accessTokenInMemory = token;
  if (typeof window === 'undefined') return;
  try {
    if (token) {
      localStorage.setItem(SESSION_HINT_KEY, '1');
    } else {
      localStorage.removeItem(SESSION_HINT_KEY);
      localStorage.removeItem(VIP_HINT_KEY);
    }
  } catch {
    // Storage can be blocked; the in-memory token still works.
  }
}

/** Also not a credential: whether that customer was a VIP. See PRICE_WAIT_SCRIPT. */
const VIP_HINT_KEY = 'kickat_is_vip';

export function setVipHint(isVip: boolean): void {
  try {
    localStorage.setItem(VIP_HINT_KEY, isVip ? '1' : '0');
  } catch {
    // Storage can be blocked; then nobody stays logged in between visits either.
  }
}

/**
 * The ready-made pages have the normal prices. This runs before the browser paints them, and
 * hides them (see globals.css) unless this is a guest or a customer known not to be a VIP.
 * AuthProvider shows them again once it knows who the customer is.
 */
export const PRICE_WAIT_SCRIPT = `try{if((localStorage.getItem('${SESSION_HINT_KEY}')||localStorage.getItem('${LEGACY_TOKEN_KEY}'))&&localStorage.getItem('${VIP_HINT_KEY}')!=='0')document.documentElement.setAttribute('data-price-wait','')}catch(e){}`;

/** Called by AuthProvider once the page-load session restore has settled. */
export function markAuthReady(): void {
  resolveAuthReady();
}

/** Whether this browser was logged in when it last used the site. */
export function hasSessionHint(): boolean {
  try {
    return localStorage.getItem(SESSION_HINT_KEY) !== null;
  } catch {
    // Treat blocked storage as a guest.
    return false;
  }
}

/**
 * Resolves with the access token once any existing session has been restored.
 * Guests are not delayed.
 */
export async function waitForAccessToken(): Promise<string | null> {
  if (!accessTokenInMemory && typeof window !== 'undefined' && hasSessionHint()) {
    await authReady;
  }
  return accessTokenInMemory;
}

export function setOnUnauthenticated(handler: () => void): void {
  onUnauthenticatedHandler = handler;
}

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((promise) => {
    if (error) {
      promise.reject(error);
    } else {
      promise.resolve(token!);
    }
  });
  failedQueue = [];
};

/** fetch, but a failed connection has a message that customers may see. It has no `status`. */
async function send(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (cause) {
    if ((cause as Error | undefined)?.name === 'AbortError') throw cause;
    throw new Error(ERROR_MESSAGES.network, { cause });
  }
}

/**
 * A wrapper around native fetch API handling:
 * - Base URL prefixing
 * - JSON stringifying
 * - Attaching Bearer token from client memory
 * - Passing HttpOnly credentials (cookies)
 * - Automatic 401 token refresh queueing & retry
 * - Errors whose message is safe to show; check `status`, not the message, to tell them apart
 */
export async function api<T>(endpoint: string, options: FetchOptions = {}): Promise<T> {
  const { data, headers, ...customConfig } = options;

  const isAuthEndpoint =
    endpoint.includes('/auth/refresh') ||
    endpoint.includes('/auth/logout') ||
    endpoint.includes('/auth/logout-all') ||
    endpoint.includes('/auth/otp/send') ||
    endpoint.includes('/auth/otp/verify') ||
    endpoint.includes('/auth/email-otp') ||
    endpoint.includes('/auth/google');

  // Auth endpoints must not wait: the session restore itself goes through here.
  const token = isAuthEndpoint ? getAccessToken() : await waitForAccessToken();

  const config: RequestInit = {
    ...customConfig,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  };

  if (data) {
    config.body = JSON.stringify(data);
  }

  let cleanEndpoint = endpoint;
  if (cleanEndpoint.startsWith('/v1/')) {
    cleanEndpoint = cleanEndpoint.substring(3);
  } else if (cleanEndpoint.startsWith('v1/')) {
    cleanEndpoint = cleanEndpoint.substring(3);
  }
  const url = `${CONFIG.API_BASE_URL}${cleanEndpoint.startsWith('/') ? cleanEndpoint : `/${cleanEndpoint}`}`;

  let response = await send(url, config);

  // The session restore may have finished while this request was in flight.
  if (response.status === 401 && !isAuthEndpoint && typeof window !== 'undefined') {
    await authReady;
    const restoredToken = getAccessToken();
    if (restoredToken && restoredToken !== token) {
      response = await send(url, {
        ...config,
        headers: {
          ...(config.headers as Record<string, string>),
          Authorization: `Bearer ${restoredToken}`,
        },
      });
    }
  }

  // Attempt automatic token refresh on 401 Unauthorized for non-auth endpoints
  if (response.status === 401 && !isAuthEndpoint) {
    if (isRefreshing) {
      try {
        const newToken = await new Promise<string>((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        });
        const retryHeaders = {
          ...(config.headers as Record<string, string>),
          Authorization: `Bearer ${newToken}`,
        };
        response = await send(url, { ...config, headers: retryHeaders });
      } catch (err) {
        throw err;
      }
    } else {
      isRefreshing = true;

      try {
        const refreshRes = await send(`${CONFIG.API_BASE_URL}/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
        });

        if (refreshRes.ok) {
          const refreshData = await refreshRes.json();
          const newAccessToken = refreshData.accessToken;

          if (newAccessToken) {
            setAccessToken(newAccessToken);
            processQueue(null, newAccessToken);

            const retryHeaders = {
              ...(config.headers as Record<string, string>),
              Authorization: `Bearer ${newAccessToken}`,
            };
            response = await send(url, { ...config, headers: retryHeaders });
          } else {
            throw createApiError(401, 'No access token returned from refresh');
          }
        } else {
          const errorData = await refreshRes.json().catch(() => ({}));
          const refreshError = createApiError(refreshRes.status, errorData?.message);
          processQueue(refreshError, null);
          setAccessToken(null);

          if (onUnauthenticatedHandler) {
            onUnauthenticatedHandler();
          }
          throw refreshError;
        }
      } catch (refreshErr) {
        processQueue(refreshErr, null);
        setAccessToken(null);

        if (onUnauthenticatedHandler) {
          onUnauthenticatedHandler();
        }
        throw refreshErr;
      } finally {
        isRefreshing = false;
      }
    }
  }

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    throw createApiError(response.status, errorData?.message ?? response.statusText);
  }

  if (response.status === 204 || response.headers.get('content-length') === '0') {
    return {} as T;
  }

  return response.json();
}
