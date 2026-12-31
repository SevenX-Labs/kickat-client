import { api } from './api';

export interface CouponHint {
  code: string;
  title: string;
  label: string;
  audience: 'EVERYONE' | 'FIRST_ORDER';
  minOrderRupees: number;
  autoApply: boolean;
}

export interface CustomerCoupon {
  id: string;
  code: string;
  title: string;
  label: string;
  type: 'PERCENT' | 'FIXED';
  value: number;
  maxDiscountRupees: number | null;
  minOrderRupees: number;
  audience: 'EVERYONE' | 'FIRST_ORDER';
  autoApply: boolean;
  startsAt: string | null;
  endsAt: string | null;
  eligible: boolean;
  reasonCode: string | null;
  reasonMessage: string | null;
  discountPaise: number;
  discountRupees: number;
}

export interface CouponEvaluateResponse {
  success: boolean;
  applied: CustomerCoupon | null;
  autoApplied: boolean;
  error: string | null;
  reasonCode: string | null;
}

export interface AvailableCouponsResponse {
  success: boolean;
  available: CustomerCoupon[];
  unavailable: CustomerCoupon[];
  autoApplyCoupon: CustomerCoupon | null;
}

const DISMISSED_KEY = 'kickat_coupon_dismissed';
const SELECTED_CODE_KEY = 'kickat_coupon_code';

export function formatRsAmount(amount: number): string {
  const n = Number(amount || 0);
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
}

export function getSavedCouponCode(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return sessionStorage.getItem(SELECTED_CODE_KEY) || null;
  } catch {
    return null;
  }
}

export function setSavedCouponCode(code: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (code) {
      sessionStorage.setItem(SELECTED_CODE_KEY, code.toUpperCase());
      sessionStorage.removeItem(DISMISSED_KEY);
    } else {
      sessionStorage.removeItem(SELECTED_CODE_KEY);
    }
  } catch {}
}

export function isAutoCouponDismissed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return sessionStorage.getItem(DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function setAutoCouponDismissed(dismissed: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (dismissed) {
      sessionStorage.setItem(DISMISSED_KEY, '1');
      sessionStorage.removeItem(SELECTED_CODE_KEY);
    } else {
      sessionStorage.removeItem(DISMISSED_KEY);
    }
  } catch {}
}

export function clearCheckoutCouponState(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(DISMISSED_KEY);
    sessionStorage.removeItem(SELECTED_CODE_KEY);
  } catch {}
}

export const couponsService = {
  async getPublicHints(): Promise<CouponHint[]> {
    const res = await api<{ success: boolean; hints: CouponHint[] }>('/coupons/public-hints', {
      cache: 'no-store',
    });
    return res?.hints || [];
  },

  async getAvailable(params: {
    orderAmount: number;
    grandTotalBeforeCoupon?: number;
    skipAutoApply?: boolean;
  }): Promise<AvailableCouponsResponse> {
    const q = new URLSearchParams();
    q.set('orderAmount', String(params.orderAmount));
    if (params.grandTotalBeforeCoupon !== undefined) {
      q.set('grandTotalBeforeCoupon', String(params.grandTotalBeforeCoupon));
    }
    if (params.skipAutoApply) {
      q.set('skipAutoApply', '1');
    }
    return api<AvailableCouponsResponse>(`/coupons/available?${q.toString()}`, {
      cache: 'no-store',
    });
  },

  async evaluate(params: {
    code?: string;
    orderAmount: number;
    grandTotalBeforeCoupon?: number;
    skipAutoApply?: boolean;
  }): Promise<CouponEvaluateResponse> {
    return api<CouponEvaluateResponse>('/coupons/evaluate', {
      method: 'POST',
      data: params as unknown as Record<string, unknown>,
      cache: 'no-store',
    });
  },
};
