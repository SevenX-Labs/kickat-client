"use client";

import { useState } from 'react';
import KickCoinIcon from './KickCoinIcon';
import styles from './KickCoins.module.css';
import type { KickCoinsQuote } from '@/services/kickcoinsService';

export interface KickCoinsBoxProps {
  quote: KickCoinsQuote | null;
  checked: boolean;
  onChange: (next: boolean) => void;
  hasActiveCoupon?: boolean;
  onReplaceCouponWithCoins?: () => void;
}

export default function KickCoinsBox({
  quote,
  checked,
  onChange,
  hasActiveCoupon = false,
  onReplaceCouponWithCoins,
}: KickCoinsBoxProps) {
  const [popped, setPopped] = useState(false);

  if (!quote || !quote.enabled) return null;

  if (hasActiveCoupon && quote.usableBalance > 0) {
    return (
      <div className={styles.checkoutBox}>
        <div className={styles.couponPrompt}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <KickCoinIcon size={24} />
            <span>Use KickCoins instead of your coupon?</span>
          </div>
          <div className={styles.actionsRow}>
            {onReplaceCouponWithCoins && (
              <button type="button" onClick={onReplaceCouponWithCoins} className={styles.primaryBtn}>
                Use KickCoins
              </button>
            )}
            <button type="button" onClick={() => onChange(false)} className={styles.secondaryBtn}>
              Keep coupon
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!quote.eligible || quote.coinsToUse <= 0) {
    if (!quote.willGetScratchCard) return null;
    return (
      <div className={styles.checkoutHint}>
        <KickCoinIcon size={20} />
        <span>Get a scratch card with this order</span>
      </div>
    );
  }

  const rsText = Number.isInteger(quote.discountRupees)
    ? String(quote.discountRupees)
    : quote.discountRupees.toFixed(2);

  const handleToggle = (next: boolean) => {
    onChange(next);
    if (next) {
      setPopped(false);
      requestAnimationFrame(() => setPopped(true));
    }
  };

  return (
    <div className={`${styles.checkoutBox} ${checked ? styles.checkoutBoxActive : ''}`}>
      <label className={styles.checkoutLabel}>
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => handleToggle(e.target.checked)}
          className={styles.checkboxInput}
        />
        <span className={popped && checked ? styles.coinPop : undefined}>
          <KickCoinIcon size={28} glow={checked} />
        </span>
        <span className={styles.checkoutText}>
          Use {quote.coinsToUse.toLocaleString('en-IN')} KickCoins on this order, save Rs {rsText}
        </span>
      </label>
    </div>
  );
}

