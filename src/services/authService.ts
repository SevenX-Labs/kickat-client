import { api, setAccessToken } from './api';
import { CONFIG } from '../constants/config';

export interface AuthUser {
  id: string;
  email?: string | null;
  phone?: string | null;
  name?: string | null;
  isEmailVerified?: boolean;
  isPhoneVerified?: boolean;
  isVip?: boolean;
  vipSince?: string | null;
  profileCompleted?: boolean;
  isProfileComplete?: boolean;
  isNewUser?: boolean;
}

export interface SendOtpResponse {
  success: boolean;
  message: string;
}

export interface AuthResponse {
  success: boolean;
  accessToken: string;
  isNewUser?: boolean;
  user: AuthUser;
  message?: string;
}

export interface RefreshTokenResponse {
  success: boolean;
  accessToken: string;
  user?: AuthUser;
}

export interface MessageResponse {
  success: boolean;
  message: string;
}

export function sanitizeIndianPhone(rawPhone?: string): string | undefined {
  if (!rawPhone) return undefined;
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length === 10) {
    return `+91${digits}`;
  }
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+${digits}`;
  }
  return rawPhone.replace(/[\s-]/g, '').trim();
}

let activeRefreshPromise: Promise<RefreshTokenResponse> | null = null;

export const authService = {
  /**
   * Request 6-digit Mobile OTP via SMS (POST /auth/otp/send)
   */
  async sendMobileOtp(phone: string): Promise<SendOtpResponse> {
    const sanitizedPhone = sanitizeIndianPhone(phone) || phone;
    return api<SendOtpResponse>('/auth/otp/send', {
      method: 'POST',
      data: { phone: sanitizedPhone },
    });
  },

  /**
   * Verify Mobile OTP (POST /auth/otp/verify)
   * Sets isPhoneVerified: true and issues tokens (refreshToken in HttpOnly cookie, accessToken in memory)
   */
  async verifyMobileOtp(phone: string, otp: string): Promise<AuthResponse> {
    const sanitizedPhone = sanitizeIndianPhone(phone) || phone;
    const res = await api<AuthResponse>('/auth/otp/verify', {
      method: 'POST',
      data: { phone: sanitizedPhone, otp },
    });

    if (res.accessToken) {
      setAccessToken(res.accessToken);
    }

    return res;
  },

  /**
   * Request 6-digit Email OTP (POST /auth/email-otp/send)
   */
  async sendEmailOtp(email: string): Promise<SendOtpResponse> {
    const sanitizedEmail = email.trim().toLowerCase();
    return api<SendOtpResponse>('/auth/email-otp/send', {
      method: 'POST',
      data: { email: sanitizedEmail },
    });
  },

  /**
   * Verify Email OTP (POST /auth/email-otp/verify)
   * Sets isEmailVerified: true and issues tokens (refreshToken in HttpOnly cookie, accessToken in memory)
   */
  async verifyEmailOtp(email: string, otp: string): Promise<AuthResponse> {
    const sanitizedEmail = email.trim().toLowerCase();
    const res = await api<AuthResponse>('/auth/email-otp/verify', {
      method: 'POST',
      data: { email: sanitizedEmail, otp },
    });

    if (res.accessToken) {
      setAccessToken(res.accessToken);
    }

    return res;
  },

  /**
   * Authenticate via Google OAuth Code (POST /auth/google)
   */
  async googleAuth(code: string, redirectUri?: string): Promise<AuthResponse> {
    const defaultRedirectUri = typeof window !== 'undefined'
      ? `${window.location.origin}/auth/callback/google`
      : '/auth/callback/google';

    const res = await api<AuthResponse>('/auth/google', {
      method: 'POST',
      data: {
        code,
        redirectUri: redirectUri || defaultRedirectUri,
      },
    });

    if (res.accessToken) {
      setAccessToken(res.accessToken);
    }

    return res;
  },

  /**
   * Get Google OAuth Login Consent Screen URL (GET /auth/login/google)
   */
  getGoogleLoginUrl(): string {
    return `${CONFIG.API_BASE_URL}/auth/login/google`;
  },

  /**
   * Get Current Authenticated User Profile (GET /users/me)
   */
  async getMe(): Promise<AuthUser> {
    const res = await api<any>('/users/me', {
      method: 'GET',
    });
    const user = res?.profile?.user || res?.data || res?.user || res;
    return user;
  },

  /**
   * Rotate 30-day refreshToken cookie & issue new Bearer accessToken (POST /auth/refresh)
   * Single-flight deduplication prevents concurrent refresh requests from invalidating tokens.
   */
  async refreshToken(): Promise<RefreshTokenResponse> {
    if (activeRefreshPromise) {
      return activeRefreshPromise;
    }

    activeRefreshPromise = (async () => {
      try {
        const res = await api<any>('/auth/refresh', {
          method: 'POST',
        });

        const user = res?.profile?.user || res?.data || res?.user;
        const token = res?.accessToken;

        if (token) {
          setAccessToken(token);
        }

        return {
          success: Boolean(res?.success ?? true),
          accessToken: token,
          user,
        };
      } finally {
        activeRefreshPromise = null;
      }
    })();

    return activeRefreshPromise;
  },

  /**
   * Revoke current refresh token session & clear cookie (POST /auth/logout)
   */
  async logout(): Promise<MessageResponse> {
    try {
      await api<MessageResponse>('/auth/logout', {
        method: 'POST',
      });
    } catch {
      // The access token may simply have expired. Renew it and retry, otherwise
      // the refresh cookie survives and the next page load signs back in.
      try {
        await authService.refreshToken();
        await api<MessageResponse>('/auth/logout', { method: 'POST' });
      } catch {
        // Session already revoked
      }
    } finally {
      setAccessToken(null);
    }
    return { success: true, message: 'Logged out successfully' };
  },

  /**
   * Revoke all active sessions across all devices (POST /auth/logout-all)
   */
  async logoutAll(password?: string): Promise<MessageResponse> {
    const res = await api<MessageResponse>('/auth/logout-all', {
      method: 'POST',
      data: password ? { password } : {},
    });
    setAccessToken(null);
    return res || { success: true, message: 'All sessions revoked successfully' };
  },

  /**
   * Send Phone Verification OTP for logged in user (POST /users/mobile/send-verification)
   */
  async sendUserMobileVerification(phone?: string): Promise<SendOtpResponse> {
    const sanitizedPhone = sanitizeIndianPhone(phone);
    const data = sanitizedPhone ? { phone: sanitizedPhone } : {};
    return api<SendOtpResponse>("/users/mobile/send-verification", {
      method: "POST",
      data,
    });
  },

  /**
   * Verify Phone OTP for logged in user (POST /users/mobile/verify)
   */
  async verifyUserMobile(otp: string, phone?: string): Promise<MessageResponse> {
    const sanitizedPhone = sanitizeIndianPhone(phone);
    const data: Record<string, string> = { otp };
    if (sanitizedPhone) {
      data.phone = sanitizedPhone;
    }
    return api<MessageResponse>("/users/mobile/verify", {
      method: "POST",
      data,
    });
  },

  /**
   * Send Email Verification OTP for logged in user (POST /users/email/send-verification)
   */
  async sendUserEmailVerification(email?: string): Promise<SendOtpResponse> {
    const data = email ? { email } : {};
    return api<SendOtpResponse>("/users/email/send-verification", {
      method: "POST",
      data,
    });
  },

  /**
   * Verify Email OTP for logged in user (POST /users/email/verify)
   */
  async verifyUserEmail(otp: string, email?: string): Promise<MessageResponse> {
    const data: Record<string, string> = { otp };
    if (email) {
      data.email = email;
    }
    return api<MessageResponse>("/users/email/verify", {
      method: "POST",
      data,
    });
  },
};
