"use client";

import { useEffect, useState } from 'react';
import { X, Tag, CheckCircle2, AlertCircle, Loader2, Check } from 'lucide-react';
import {
  couponsService,
  CustomerCoupon,
  formatRsAmount,
} from '@/services/couponsService';
import styles from './Coupons.module.css';

interface CouponBottomSheetProps {
  open: boolean;
  onClose: () => void;
  orderAmount: number;
  grandTotalBeforeCoupon: number;
  appliedCode?: string | null;
  onApplyCode: (code: string) => Promise<{ ok: boolean; error?: string | null; coupon?: CustomerCoupon | null }>;
}

export default function CouponBottomSheet({
  open,
  onClose,
  orderAmount,
  grandTotalBeforeCoupon,
  appliedCode,
  onApplyCode,
}: CouponBottomSheetProps) {
  const [inputCode, setInputCode] = useState('');
  const [available, setAvailable] = useState<CustomerCoupon[]>([]);
  const [unavailable, setUnavailable] = useState<CustomerCoupon[]>([]);
  const [loading, setLoading] = useState(false);
  const [applyingCode, setApplyingCode] = useState<string | null>(null);
  const [justAppliedCode, setJustAppliedCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setJustAppliedCode(null);
    let active = true;
    setLoading(true);
    couponsService
      .getAvailable({ orderAmount, grandTotalBeforeCoupon })
      .then((res) => {
        if (!active) return;
        setAvailable(res.available || []);
        setUnavailable(res.unavailable || []);
      })
      .catch(() => {
        if (!active) return;
        setError('Could not load coupons right now.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, orderAmount, grandTotalBeforeCoupon]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleApply = async (rawCode: string) => {
    const clean = rawCode.trim().toUpperCase();
    if (!clean) {
      setError('Enter a coupon code first.');
      return;
    }
    setError(null);
    setApplyingCode(clean);
    const result = await onApplyCode(clean);
    setApplyingCode(null);
    if (result.ok) {
      setJustAppliedCode(clean);
      setInputCode('');
      setTimeout(() => {
        setJustAppliedCode(null);
        onClose();
      }, 420);
    } else {
      setError(result.error || 'This coupon cannot be applied.');
    }
  };

  const cleanInput = inputCode.trim().toUpperCase();
  const isInputApplying = Boolean(cleanInput && applyingCode === cleanInput);
  const isInputApplied = Boolean(cleanInput && justAppliedCode === cleanInput) || Boolean(justAppliedCode && !cleanInput);

  return (
    <div
      className={styles.backdrop}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Available coupons"
    >
      <div className={styles.sheet}>
        <div className={styles.sheetHeader}>
          <h3 className={styles.sheetTitle}>Coupons & Offers</h3>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Close coupons"
          >
            <X size={18} />
          </button>
        </div>

        <div className={styles.sheetBody}>
          <form
            className={styles.inlineForm}
            onSubmit={(e) => {
              e.preventDefault();
              void handleApply(inputCode);
            }}
          >
            <input
              type="text"
              value={inputCode}
              onChange={(e) => setInputCode(e.target.value.toUpperCase())}
              placeholder="Enter coupon code"
              className={styles.codeInput}
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              aria-label="Coupon code"
            />
            <button
              type="submit"
              className={`${styles.applyBtn} ${isInputApplied ? styles.applyBtnApplied : ''}`}
              disabled={applyingCode !== null || justAppliedCode !== null || !cleanInput}
              style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, minWidth: 102 }}
            >
              {isInputApplying ? (
                <>
                  <Loader2 size={15} className={styles.spinIcon} />
                  Applying...
                </>
              ) : isInputApplied ? (
                <>
                  <Check size={15} strokeWidth={2.8} />
                  Applied
                </>
              ) : (
                'Apply'
              )}
            </button>
          </form>

          {error && (
            <div className={styles.errorText} role="alert">
              <AlertCircle size={13} style={{ display: 'inline', marginRight: 5, verticalAlign: -2 }} />
              {error}
            </div>
          )}

          {loading ? (
            <div className={styles.emptyState}>
              <Loader2 size={18} className={styles.spinIcon} style={{ margin: '0 auto 6px', color: '#f99205' }} />
              Loading coupons...
            </div>
          ) : (
            <>
              {available.length > 0 && (
                <>
                  <p className={styles.sectionHeading}>Available for this order</p>
                  {available.map((coupon) => {
                    const isApplied = appliedCode === coupon.code || justAppliedCode === coupon.code;
                    const isBusy = applyingCode === coupon.code;
                    return (
                      <div key={coupon.id} className={styles.couponItem}>
                        <div className={styles.couponItemTop}>
                          <span className={styles.codePill}>{coupon.code}</span>
                          {isApplied ? (
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                color: '#15803d',
                              }}
                            >
                              <CheckCircle2 size={15} /> Applied
                            </span>
                          ) : (
                            <button
                              type="button"
                              className={styles.itemApplyBtn}
                              disabled={applyingCode !== null || justAppliedCode !== null}
                              onClick={() => void handleApply(coupon.code)}
                              style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                            >
                              {isBusy ? (
                                <>
                                  <Loader2 size={13} className={styles.spinIcon} />
                                  Applying...
                                </>
                              ) : (
                                'Apply'
                              )}
                            </button>
                          )}
                        </div>
                        <p className={styles.itemTitle}>{coupon.title}</p>
                        <div className={styles.itemSave}>
                          Save Rs {formatRsAmount(coupon.discountRupees)} on this order
                        </div>
                        {coupon.minOrderRupees > 0 && (
                          <span className={styles.subText}>
                            Minimum order Rs {formatRsAmount(coupon.minOrderRupees)}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </>
              )}

              {unavailable.length > 0 && (
                <>
                  <p className={styles.sectionHeading}>Not available right now</p>
                  {unavailable.map((coupon) => (
                    <div
                      key={coupon.id}
                      className={`${styles.couponItem} ${styles.couponItemDisabled}`}
                    >
                      <div className={styles.couponItemTop}>
                        <span className={`${styles.codePill} ${styles.codePillDisabled}`}>
                          {coupon.code}
                        </span>
                      </div>
                      <p className={styles.itemTitle}>{coupon.title}</p>
                      <div className={styles.itemReason}>
                        {coupon.reasonMessage || 'Not eligible for this order.'}
                      </div>
                    </div>
                  ))}
                </>
              )}

              {available.length === 0 && unavailable.length === 0 && (
                <div className={styles.emptyState}>
                  <Tag size={22} style={{ margin: '0 auto 6px', opacity: 0.5 }} />
                  No coupons available right now. Have a code? Enter it above.
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
