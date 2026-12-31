import { api } from './api';

export interface PublicScratchCard {
  id: string;
  orderId: string;
  status: 'UNSCRATCHED' | 'SCRATCHED' | 'EXPIRED' | 'REVOKED';
  maxCoins: number;
  maxRupees: number;
  coinsAmount: number | null;
  rupeesAmount: number | null;
  issuedAt: string;
  expiresAt: string;
  daysLeft: number;
  scratchedAt: string | null;
  coinStatus: 'PENDING' | 'LOCKED' | 'USABLE' | 'EXPIRED' | 'REVOKED' | null;
  usableAt: string | null;
  coinExpiresAt: string | null;
}

export interface KickCoinsSummary {
  enabled: boolean;
  usableCoins: number;
  usableRupees: number;
  pendingCoins: number;
  pendingRupees: number;
  lockedCoins: number;
  lockedRupees: number;
  reservedCoins: number;
  nextExpiry: {
    coins: number;
    rupees: number;
    expiresAt: string;
  } | null;
  unscratchedCardsCount: number;
  unscratchedCards: PublicScratchCard[];
}

export interface KickCoinsQuote {
  enabled: boolean;
  usableBalance: number;
  usableBalanceRupees: number;
  eligible: boolean;
  blockedReason: string | null;
  coinsToUse: number;
  discountPaise: number;
  discountRupees: number;
  finalPayablePaise: number;
  finalPayableRupees: number;
  willGetScratchCard: boolean;
  scratchCardMaxCoins: number;
}

export interface KickCoinsHistoryItem {
  id: string;
  type: string;
  coinsDelta: number;
  rupeesDelta: number;
  note: string | null;
  orderNumber: string | null;
  createdAt: string;
}

export interface KickCoinsPublicConfig {
  enabled: boolean;
  coinsPerRupee: number;
  tiers: Array<{
    minOrderRupees: number;
    maxOrderRupees: number | null;
    minCoins: number;
    maxCoins: number;
  }>;
  chances: {
    lowPct: number;
    midPct: number;
    highPct: number;
    maxPct: number;
  };
  redeemPercent: number;
  maxCoinsPerOrder: number;
  maxRupeesPerOrder: number;
  cardExpiryDays: number;
  coinExpiryDays: number;
  returnWindowDays: number;
  returnedCoinMinDays: number;
  thousandCoinLimitCount: number;
  thousandCoinWindowDays: number;
  thousandCoinFallbackCap: number;
  antiCheatWindowDays: number;
}

export function formatCoinsLabel(coins: number): string {
  const rs = coins / 10;
  const rsText = Number.isInteger(rs) ? String(rs) : rs.toFixed(2);
  return `${coins.toLocaleString('en-IN')} KickCoins (Rs ${rsText})`;
}

export function dispatchKickCoinsUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('kickcoins-updated'));
  }
}

export const kickcoinsService = {
  async getConfig(): Promise<KickCoinsPublicConfig> {
    const res = await api<{ success: boolean; config: KickCoinsPublicConfig }>('/kickcoins/config', {
      cache: 'no-store',
    });
    return res.config;
  },

  async getSummary(): Promise<KickCoinsSummary> {
    return api<KickCoinsSummary & { success: boolean }>('/kickcoins/summary', {
      cache: 'no-store',
    });
  },

  async getCards(): Promise<PublicScratchCard[]> {
    const res = await api<{ success: boolean; cards: PublicScratchCard[] }>('/kickcoins/cards', {
      cache: 'no-store',
    });
    return res.cards || [];
  },

  async scratchCard(cardId: string): Promise<{
    success: boolean;
    alreadyScratched: boolean;
    card: PublicScratchCard;
  }> {
    const res = await api<{
      success: boolean;
      alreadyScratched: boolean;
      card: PublicScratchCard;
    }>(`/kickcoins/cards/${encodeURIComponent(cardId)}/scratch`, {
      method: 'POST',
      cache: 'no-store',
    });
    dispatchKickCoinsUpdated();
    return res;
  },

  async getHistory(params?: { filter?: 'all' | 'earned' | 'used' | 'expired'; page?: number; limit?: number }) {
    const q = new URLSearchParams();
    if (params?.filter) q.set('filter', params.filter);
    if (params?.page) q.set('page', String(params.page));
    if (params?.limit) q.set('limit', String(params.limit));
    const qs = q.toString();
    return api<{
      success: boolean;
      items: KickCoinsHistoryItem[];
      pagination: { total: number; page: number; limit: number; totalPages: number };
    }>(`/kickcoins/history${qs ? `?${qs}` : ''}`, { cache: 'no-store' });
  },

  async getQuote(params: {
    orderAmount: number;
    grandTotalBeforeCoins: number;
    hasActiveCoupon?: boolean;
  }): Promise<KickCoinsQuote> {
    return api<KickCoinsQuote & { success: boolean }>('/kickcoins/quote', {
      method: 'POST',
      data: params as unknown as Record<string, unknown>,
      cache: 'no-store',
    });
  },
};

