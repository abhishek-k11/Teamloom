import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '@/store/auth.store';
import { updateToken as updateSocketToken } from '@/lib/socket';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

export const apiClient = axios.create({
  baseURL: `${API_BASE_URL}/api/v1`,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15_000,
});

// Attach JWT token and organization context to every request
apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const { accessToken, currentOrganizationId } = useAuthStore.getState();
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  if (currentOrganizationId) {
    config.headers['x-organization-id'] = currentOrganizationId;
  }
  return config;
});

// Handle 401 → attempt token refresh, then retry
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
}> = [];

function processQueue(error: unknown, token: string | null) {
  failedQueue.forEach((promise) => {
    if (token) {
      promise.resolve(token);
    } else {
      promise.reject(error);
    }
  });
  failedQueue = [];
}

/**
 * Get a new access token. Tabs share one refresh token that works only once, so
 * they take turns, and a tab first checks whether another one already renewed it.
 */
async function renewAccessToken(staleToken: string): Promise<string> {
  const renew = async (): Promise<string> => {
    await useAuthStore.persist.rehydrate();
    const { accessToken, refreshToken, setTokens } = useAuthStore.getState();
    if (accessToken && accessToken !== staleToken) return accessToken;

    const { data } = await axios.post(`${API_BASE_URL}/api/v1/auth/refresh`, {
      refreshToken,
    });
    setTokens(data.data.accessToken, data.data.refreshToken);
    return data.data.accessToken;
  };

  // navigator.locks exists only on HTTPS and localhost
  return navigator.locks
    ? navigator.locks.request('auth-refresh', renew)
    : renew();
}

/** The server refused the refresh token, as opposed to being unreachable. */
function isRejected(error: unknown): boolean {
  const status = axios.isAxiosError(error) ? error.response?.status : undefined;
  return status === 400 || status === 401 || status === 403;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & {
      _retry?: boolean;
    };

    if (error.response?.status !== 401 || originalRequest._retry) {
      return Promise.reject(error);
    }

    const { refreshToken, logout } = useAuthStore.getState();
    if (!refreshToken) {
      logout();
      return Promise.reject(error);
    }

    if (isRefreshing) {
      return new Promise<string>((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      }).then((token) => {
        originalRequest.headers.Authorization = `Bearer ${token}`;
        return apiClient(originalRequest);
      });
    }

    isRefreshing = true;
    originalRequest._retry = true;

    try {
      // Compare with the token this request used; a parallel one may have renewed it.
      const usedToken = String(originalRequest.headers.Authorization ?? '').replace('Bearer ', '');
      const newAccessToken = await renewAccessToken(usedToken);
      updateSocketToken(newAccessToken);
      processQueue(null, newAccessToken);
      originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
      return apiClient(originalRequest);
    } catch (refreshError) {
      processQueue(refreshError, null);
      if (isRejected(refreshError)) logout();
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  },
);
