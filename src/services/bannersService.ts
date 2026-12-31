import { api } from './api';

export interface PublicBannerCoupon {
  code: string;
  title: string;
  audience: 'EVERYONE' | 'FIRST_ORDER';
  autoApply: boolean;
  discountText: string;
  audienceText: string | null;
  conditions: string[];
  autoApplyText: string | null;
  fullSentence: string;
  announcementText: string;
  endDateText: string | null;
  endsAt: string | null;
}

export interface PublicBanner {
  id: string;
  bannerKind: 'COUPON' | 'IMAGE';
  heading: string | null;
  subtext: string | null;
  buttonText: string | null;
  imageUrl: string | null;
  mobileImageUrl: string | null;
  imageAlt: string | null;
  linkUrl: string | null;
  theme: 'ORANGE' | 'CREAM' | 'NAVY';
  textAlign: 'LEFT' | 'CENTER' | 'RIGHT';
  textTone: 'LIGHT' | 'DARK';
  imageOnly: boolean;
  order: number;
  startsAt: string | null;
  endsAt: string | null;
  coupon: PublicBannerCoupon | null;
}

export interface HomeBannersResponse {
  success: boolean;
  banners: PublicBanner[];
  firstCouponAnnouncement?: string | null;
}

export function isSafeLink(url?: string | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    return new URL(trimmed).protocol === 'https:';
  } catch {
    return false;
  }
}

export function deriveAvifUrl(url?: string | null): string | null {
  if (!url) return null;
  if (/\.webp(\?.*)?$/i.test(url)) {
    return url.replace(/\.webp(\?.*)?$/i, '.avif$1');
  }
  return null;
}

export function toRupeeSymbol(text?: string | null): string {
  if (!text) return '';
  return text.replace(/\bRs\.?\s*/gi, '₹');
}

export function isBannerInDateWindow(banner: PublicBanner, nowMs: number = Date.now()): boolean {
  if (banner.startsAt && nowMs < new Date(banner.startsAt).getTime()) return false;
  if (banner.endsAt && nowMs > new Date(banner.endsAt).getTime()) return false;
  if (banner.bannerKind === 'COUPON' && banner.coupon?.endsAt) {
    if (nowMs > new Date(banner.coupon.endsAt).getTime()) return false;
  }
  return true;
}

export const bannersService = {
  async getPublicBanners(): Promise<HomeBannersResponse> {
    return api<HomeBannersResponse>('/home/banners');
  },

  async getFirstOrderEligible(): Promise<boolean> {
    const res = await api<{ success: boolean; firstOrderEligible: boolean }>(
      '/coupons/first-order-eligible',
      { cache: 'no-store' },
    );
    return Boolean(res?.firstOrderEligible);
  },
};
