"use client";

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { Tag, CheckCircle2, Sparkles, Loader2, Check, X, AlertCircle } from 'lucide-react';
import {
  CouponHint,
  CustomerCoupon,
  formatRsAmount,
} from '@/services/couponsService';
import CouponBottomSheet from './CouponBottomSheet';
import styles from './Coupons.module.css';

interface CouponApplyResult {
  ok: boolean;
  error?: string | null;
  coupon?: CustomerCoupon | null;
}

interface CouponCardProps {
  isAuthenticated: boolean;
  orderAmount: number;
  grandTotalBeforeCoupon: number;
  appliedCoupon: CustomerCoupon | null;
  autoApplied?: boolean;
  guestHint?: CouponHint | null;
  notice?: string | null;
  error?: string | null;
  onApplyCode: (code: string) => Promise<CouponApplyResult>;
  onRemove: () => void;
}

const CONFETTI_PIECES = [
  { dx: '-95px', dy: '-75px', rot: '220deg', color: '#F99205', delay: '0s' },
  { dx: '-60px', dy: '-95px', rot: '-180deg', color: '#16A34A', delay: '0.03s' },
  { dx: '-20px', dy: '-105px', rot: '140deg', color: '#FBBF24', delay: '0.05s' },
  { dx: '25px', dy: '-100px', rot: '-210deg', color: '#22C55E', delay: '0.02s' },
  { dx: '70px', dy: '-85px', rot: '250deg', color: '#FB923C', delay: '0.04s' },
  { dx: '105px', dy: '-55px', rot: '-160deg', color: '#F59E0B', delay: '0.01s' },
  { dx: '-105px', dy: '-20px', rot: '190deg', color: '#4ADE80', delay: '0.06s' },
  { dx: '110px', dy: '0px', rot: '-220deg', color: '#F99205', delay: '0.05s' },
  { dx: '-85px', dy: '40px', rot: '170deg', color: '#FBBF24', delay: '0.07s' },
  { dx: '85px', dy: '45px', rot: '-190deg', color: '#16A34A', delay: '0.06s' },
  { dx: '-45px', dy: '-55px', rot: '310deg', color: '#FB923C', delay: '0.08s' },
  { dx: '45px', dy: '-50px', rot: '-280deg', color: '#22C55E', delay: '0.07s' },
];

export default function CouponCard({
  isAuthenticated,
  orderAmount,
  grandTotalBeforeCoupon,
  appliedCoupon,
  autoApplied = false,
  guestHint,
  notice,
  error,
  onApplyCode,
  onRemove,
}: CouponCardProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [inlineCode, setInlineCode] = useState('');
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [applyPhase, setApplyPhase] = useState<'idle' | 'loading' | 'applied'>('idle');
  const [celebrationCoupon, setCelebrationCoupon] = useState<CustomerCoupon | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!celebrationCoupon) return;
    const timer = setTimeout(() => setCelebrationCoupon(null), 3000);
    return () => clearTimeout(timer);
  }, [celebrationCoupon]);

  const handleApplyWithCelebration = async (rawCode: string, fromInline = false): Promise<CouponApplyResult> => {
    const clean = rawCode.trim().toUpperCase();
    if (!clean) {
      if (fromInline) setInlineError('Enter a coupon code first.');
      return { ok: false, error: 'Enter a coupon code first.' };
    }
    setInlineError(null);
    if (fromInline) setApplyPhase('loading');

    const result = await onApplyCode(clean);

    if (result.ok) {
      if (fromInline) {
        setApplyPhase('applied');
        setInlineCode('');
        setTimeout(() => setApplyPhase('idle'), 650);
      }
      if (result.coupon) {
        setCelebrationCoupon(result.coupon);
      }
    } else {
      if (fromInline) {
        setApplyPhase('idle');
        setInlineError(result.error || 'This coupon cannot be applied.');
      }
    }
    return result;
  };

  if (!isAuthenticated) {
    if (!guestHint) return null;
    return (
      <div className={`${styles.card} ${styles.hintCard}`}>
        <div className={styles.topRow}>
          <div className={styles.leftGroup}>
            <span className={styles.iconBadge}>
              <Sparkles size={16} />
            </span>
            <div className={styles.titleCol}>
              <span className={styles.primaryText}>{guestHint.title}</span>
              <span className={styles.subText}>Sign in at checkout to apply offers</span>
            </div>
          </div>
          <Link
            href="/login?redirect=/checkout"
            className={styles.actionBtn}
            style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}
          >
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  const displayError = inlineError || error;
  const offerDetailText = celebrationCoupon
    ? celebrationCoupon.type === 'PERCENT'
      ? `${celebrationCoupon.value}% off${celebrationCoupon.maxDiscountRupees ? ` (up to Rs ${formatRsAmount(celebrationCoupon.maxDiscountRupees)})` : ''}`
      : `Flat Rs ${formatRsAmount(celebrationCoupon.value)} off`
    : '';

  return (
    <>
      {appliedCoupon ? (
        <div className={`${styles.card} ${styles.appliedCard}`}>
          <div className={styles.topRow}>
            <div className={styles.leftGroup}>
              <span className={`${styles.iconBadge} ${styles.appliedIconBadge}`}>
                <CheckCircle2 size={17} />
              </span>
              <div className={styles.titleCol}>
                <span className={`${styles.primaryText} ${styles.appliedText}`}>
                  {appliedCoupon.code} applied, you saved Rs{' '}
                  {formatRsAmount(appliedCoupon.discountRupees)}
                </span>
                <span className={`${styles.subText} ${styles.appliedSub}`}>
                  {autoApplied ? 'Best offer applied automatically' : appliedCoupon.label || appliedCoupon.title}
                </span>
              </div>
            </div>
            <button type="button" className={styles.removeBtn} onClick={onRemove}>
              Remove
            </button>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <button
              type="button"
              className={styles.actionBtn}
              onClick={() => setSheetOpen(true)}
            >
              View coupons
            </button>
          </div>
          {notice && <div className={styles.noticeBanner}>{notice}</div>}
        </div>
      ) : (
        <div className={styles.card}>
          <div className={styles.topRow}>
            <div className={styles.leftGroup}>
              <span className={styles.iconBadge}>
                <Tag size={16} />
              </span>
              <div className={styles.titleCol}>
                <span className={styles.primaryText}>Have a coupon code?</span>
                <span className={styles.subText}>Apply a code or pick an offer</span>
              </div>
            </div>
            <button
              type="button"
              className={styles.viewAllLinkBtn}
              onClick={() => setSheetOpen(true)}
            >
              View coupons
            </button>
          </div>

          <form
            className={styles.inlineForm}
            onSubmit={(e) => {
              e.preventDefault();
              void handleApplyWithCelebration(inlineCode, true);
            }}
          >
            <input
              type="text"
              value={inlineCode}
              onChange={(e) => {
                setInlineCode(e.target.value.toUpperCase());
                if (inlineError) setInlineError(null);
              }}
              placeholder="Enter coupon code"
              className={styles.codeInput}
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              aria-label="Coupon code"
              disabled={applyPhase === 'loading'}
            />
            <button
              type="submit"
              className={`${styles.applyBtn} ${applyPhase === 'applied' ? styles.applyBtnApplied : ''}`}
              disabled={applyPhase !== 'idle' || !inlineCode.trim()}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                minWidth: 102,
              }}
            >
              {applyPhase === 'loading' ? (
                <>
                  <Loader2 size={15} className={styles.spinIcon} />
                  Applying...
                </>
              ) : applyPhase === 'applied' ? (
                <>
                  <Check size={15} strokeWidth={2.8} />
                  Applied
                </>
              ) : (
                'Apply'
              )}
            </button>
          </form>

          {notice && <div className={styles.noticeBanner}>{notice}</div>}
          {displayError && (
            <div className={styles.errorText} role="alert">
              <AlertCircle size={13} style={{ display: 'inline', marginRight: 5, verticalAlign: -2 }} />
              {displayError}
            </div>
          )}
        </div>
      )}

      <CouponBottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        orderAmount={orderAmount}
        grandTotalBeforeCoupon={grandTotalBeforeCoupon}
        appliedCode={appliedCoupon?.code ?? null}
        onApplyCode={(code) => handleApplyWithCelebration(code, false)}
      />

      {mounted &&
        celebrationCoupon &&
        createPortal(
          <div
            className={styles.celebrationOverlay}
            onClick={(e) => {
              if (e.target === e.currentTarget) setCelebrationCoupon(null);
            }}
            role="status"
            aria-live="polite"
          >
            <div className={styles.celebrationCard}>
              <button
                type="button"
                className={styles.celebrationClose}
                onClick={() => setCelebrationCoupon(null)}
                aria-label="Close message"
              >
                <X size={16} />
              </button>

              <div className={styles.confettiLayer} aria-hidden="true">
                {CONFETTI_PIECES.map((piece, idx) => (
                  <span
                    key={idx}
                    className={styles.confettiPiece}
                    style={
                      {
                        backgroundColor: piece.color,
                        animationDelay: piece.delay,
                        '--dx': piece.dx,
                        '--dy': piece.dy,
                        '--rot': piece.rot,
                      } as React.CSSProperties
                    }
                  />
                ))}
              </div>

              <div className={styles.celebrationIconWrap}>
                <Check size={30} strokeWidth={3} />
              </div>
              <div className={styles.celebrationCodeChip}>
                <Tag size={12} />
                {celebrationCoupon.code}
              </div>
              <h3 className={styles.celebrationTitle}>Coupon applied successfully!</h3>
              <p className={styles.celebrationSavings}>
                You saved Rs {formatRsAmount(celebrationCoupon.discountRupees)}
              </p>
              <p className={styles.celebrationSub}>{offerDetailText}</p>
              <button
                type="button"
                className={styles.celebrationBtn}
                onClick={() => setCelebrationCoupon(null)}
              >
                Continue
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
