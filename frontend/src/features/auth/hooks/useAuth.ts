'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import {
  authApi,
  type RegisterPayload,
  type LoginPayload,
} from '@/lib/api/auth.api';
import { useAuthStore } from '@/store/auth.store';
import { useNotificationStore } from '@/store/notification.store';
import { disconnectSocket } from '@/lib/socket';

/** Drop cached data so the next account on this browser never sees it. */
function useClearUserData() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.clear();
    useNotificationStore.getState().clearNotifications();
  };
}

/** Navigation and the live connection after login are owned by useSessionGuard('guest'); a second push here can hang on a blank page. */
export function useLogin() {
  const clearUserData = useClearUserData();
  const setAuth = useAuthStore((s) => s.setAuth);

  return useMutation({
    mutationFn: (payload: LoginPayload) => authApi.login(payload),
    onSuccess: ({ data }) => {
      const inner = data.data;
      if (!inner?.user || !inner.accessToken || !inner.refreshToken) return;
      const { user, accessToken, refreshToken } = inner;
      clearUserData();
      setAuth(user, accessToken, refreshToken);
    },
  });
}

export function useRegister() {
  const router = useRouter();

  return useMutation({
    mutationFn: (payload: RegisterPayload) => authApi.register(payload),
    onSuccess: ({ data }) => {
      const inner = data.data;
      if (inner?.nextStep === 'VERIFY_EMAIL' && inner.email) {
        router.push(
          `/auth/check-email?email=${encodeURIComponent(inner.email)}`,
        );
        return;
      }
    },
  });
}

type VerifyEmailOptions = {
  /** Default `/`. Set `null` to stay on the page (e.g. verification success UI). */
  redirectTo?: string | null;
};

export function useVerifyEmail(options?: VerifyEmailOptions) {
  const router = useRouter();
  const setAuth = useAuthStore((s) => s.setAuth);
  const redirectTo = options?.redirectTo !== undefined ? options.redirectTo : '/';

  return useMutation({
    mutationFn: (token: string) => authApi.verifyEmail(token),
    onSuccess: ({ data }) => {
      const inner = data.data;
      if (!inner?.accessToken || !inner.user) return;
      setAuth(inner.user, inner.accessToken, inner.refreshToken);
      if (redirectTo != null) router.push(redirectTo);
    },
  });
}

export function useResendVerification() {
  return useMutation({
    mutationFn: (email: string) => authApi.resendVerificationEmail(email),
  });
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: (email: string) => authApi.forgotPassword(email),
  });
}

export function useResetPassword() {
  const router = useRouter();

  return useMutation({
    mutationFn: (args: { token: string; password: string }) =>
      authApi.resetPassword(args.token, args.password),
    onSuccess: () => {
      router.push('/login?reset=1');
    },
  });
}

export function useLogout() {
  const clearUserData = useClearUserData();
  const router = useRouter();
  const logout = useAuthStore((s) => s.logout);

  return useMutation({
    mutationFn: () => authApi.logout(useAuthStore.getState().refreshToken),
    onSettled: () => {
      disconnectSocket();
      logout();
      clearUserData();
      router.push('/login');
    },
  });
}
