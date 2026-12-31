"use client";

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import KickCoinIcon from './KickCoinIcon';
import styles from './KickCoins.module.css';
import {
  PublicScratchCard,
  formatCoinsLabel,
  kickcoinsService,
} from '@/services/kickcoinsService';

const KickCoinCelebration = dynamic(() => import('./KickCoinCelebration'), {
  ssr: false,
});

export interface ScratchCardModalProps {
  isOpen: boolean;
  card: PublicScratchCard | null;
  onClose: () => void;
  onScratched?: (updatedCard: PublicScratchCard) => void;
}

function vibrateSafely(pattern: number | number[]) {
  if (typeof window === 'undefined') return;
  try {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore on unsupported devices (e.g. iPhone Safari)
  }
}

export default function ScratchCardModal({
  isOpen,
  card,
  onClose,
  onScratched,
}: ScratchCardModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scratchingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const lastVibeRef = useRef(0);
  const strokeCountRef = useRef(0);
  const scratchPromiseRef = useRef<Promise<PublicScratchCard | null> | null>(null);

  const [activeCard, setActiveCard] = useState<PublicScratchCard | null>(card);
  const [revealed, setRevealed] = useState(false);
  const [hasFoil, setHasFoil] = useState(card?.status === 'UNSCRATCHED');
  const [loadingScratch, setLoadingScratch] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [displayCoins, setDisplayCoins] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      setReducedMotion(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }
  }, []);

  useEffect(() => {
    setActiveCard(card);
    setError(null);
    setLoadingScratch(false);
    scratchPromiseRef.current = null;
    strokeCountRef.current = 0;

    if (card?.status === 'SCRATCHED' && card.coinsAmount !== null) {
      setRevealed(true);
      setHasFoil(false);
      setDisplayCoins(card.coinsAmount);
    } else {
      setRevealed(false);
      setHasFoil(card?.status === 'UNSCRATCHED');
      setDisplayCoins(0);
    }
  }, [card, isOpen]);

  // Paint orange-gold foil with soft paw pattern + "Scratch here"
  const paintFoil = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const width = rect.width || 312;
    const height = rect.height || 206;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';

    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#FFD46F');
    grad.addColorStop(0.5, '#F99205');
    grad.addColorStop(1, '#D97200');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle paw watermark pattern
    ctx.fillStyle = 'rgba(255, 250, 232, 0.22)';
    for (let y = 24; y < height; y += 54) {
      for (let x = ((y / 54) % 2 === 0 ? 22 : 48); x < width; x += 62) {
        ctx.beginPath();
        ctx.ellipse(x, y + 6, 7, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x - 7, y - 2, 2.6, 0, Math.PI * 2);
        ctx.arc(x - 2.3, y - 5, 2.6, 0, Math.PI * 2);
        ctx.arc(x + 2.3, y - 5, 2.6, 0, Math.PI * 2);
        ctx.arc(x + 7, y - 2, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.fillStyle = '#FFFDF7';
    ctx.font = '700 21px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(130, 58, 0, 0.35)';
    ctx.shadowBlur = 10;
    ctx.fillText('Scratch here', width / 2, height / 2 - 10);
    ctx.font = '600 12px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = 'rgba(255, 253, 247, 0.88)';
    ctx.fillText('Swipe with your finger or mouse', width / 2, height / 2 + 16);
    ctx.shadowBlur = 0;
  }, []);

  useEffect(() => {
    if (isOpen && hasFoil && !revealed) {
      const id = requestAnimationFrame(paintFoil);
      return () => cancelAnimationFrame(id);
    }
  }, [isOpen, hasFoil, revealed, paintFoil]);

  // Animate coin count-up (< 2.2s, never blocks buttons)
  const runCountUp = useCallback(
    (targetCoins: number) => {
      if (reducedMotion || targetCoins <= 0) {
        setDisplayCoins(targetCoins);
        return;
      }
      const duration = Math.min(1800, 600 + targetCoins * 1.1);
      const start = performance.now();
      const tick = (now: number) => {
        const progress = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        const val = Math.round((targetCoins * eased) / 10) * 10;
        setDisplayCoins(progress >= 1 ? targetCoins : val);
        if (progress < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    },
    [reducedMotion],
  );

  // Request scratch outcome once from the server
  const ensureServerScratch = useCallback(async (): Promise<PublicScratchCard | null> => {
    if (!activeCard) return null;
    if (activeCard.status === 'SCRATCHED' && activeCard.coinsAmount !== null) {
      return activeCard;
    }
    if (scratchPromiseRef.current) return scratchPromiseRef.current;

    setLoadingScratch(true);
    setError(null);
    const p = kickcoinsService
      .scratchCard(activeCard.id)
      .then((res) => {
        setActiveCard(res.card);
        // Only notify parent on final reveal so parent refresh doesn't unmount foil mid-scratch
        return res.card;
      })
      .catch(() => {
        setError("Couldn't open your card. Try again");
        scratchPromiseRef.current = null;
        return null;
      })
      .finally(() => {
        setLoadingScratch(false);
      });
    scratchPromiseRef.current = p;
    return p;
  }, [activeCard, onScratched]);

  const finishReveal = useCallback(async () => {
    const result = await ensureServerScratch();
    if (!result || result.coinsAmount === null) {
      // Network failed: keep foil covered cleanly
      paintFoil();
      return;
    }
    setRevealed(true);
    onScratched?.(result);
    runCountUp(result.coinsAmount);
    vibrateSafely(result.coinsAmount >= 500 ? [45, 40, 75, 40, 120] : [35, 30, 60]);
  }, [ensureServerScratch, onScratched, paintFoil, runCountUp]);

  const checkScratchedRatio = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return 0;
    const ctx = canvas.getContext('2d');
    if (!ctx) return 0;
    const { width, height } = canvas;
    if (width === 0 || height === 0) return 0;
    const data = ctx.getImageData(0, 0, width, height).data;
    let transparent = 0;
    let total = 0;
    // Sample every 16th pixel for smooth low-end Android performance
    for (let i = 3; i < data.length; i += 64) {
      total++;
      if (data[i] < 128) transparent++;
    }
    return total > 0 ? transparent / total : 0;
  }, []);

  const scratchAt = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.lineWidth = 42;

    ctx.beginPath();
    if (lastPointRef.current) {
      ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    } else {
      ctx.moveTo(x - 0.5, y - 0.5);
    }
    ctx.lineTo(x, y);
    ctx.stroke();
    lastPointRef.current = { x, y };

    const now = Date.now();
    if (now - lastVibeRef.current > 110) {
      lastVibeRef.current = now;
      vibrateSafely(8);
    }

    strokeCountRef.current++;
    if (strokeCountRef.current % 6 === 0 && !revealed) {
      const ratio = checkScratchedRatio();
      if (ratio >= 0.48) {
        scratchingRef.current = false;
        void finishReveal();
      }
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (revealed || loadingScratch) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    scratchingRef.current = true;
    lastPointRef.current = null;
    // Start fetching outcome on first touch/scratch; only show after foil opens
    void ensureServerScratch().then((res) => {
      if (!res) {
        scratchingRef.current = false;
        paintFoil();
      }
    });
    scratchAt(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!scratchingRef.current || revealed) return;
    e.preventDefault();
    scratchAt(e.clientX, e.clientY);
  };

  const handlePointerUp = () => {
    scratchingRef.current = false;
    lastPointRef.current = null;
  };

  const handleCanvasKeyDown = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    if ((e.key === 'Enter' || e.key === ' ') && !revealed && !loadingScratch) {
      e.preventDefault();
      void finishReveal();
    }
  };

  if (!isOpen || !activeCard) return null;

  const isTopTier = revealed && (activeCard.coinsAmount ?? 0) >= 1000;
  const awardCoins = activeCard.coinsAmount ?? 0;
  const isUsableNow = activeCard.coinStatus === 'USABLE';

  return (
    <>
      {revealed && awardCoins > 0 && (
        <KickCoinCelebration coins={awardCoins} reducedMotion={reducedMotion} />
      )}
      <div
        className={styles.backdrop}
        role="dialog"
        aria-modal="true"
        aria-labelledby="kickcoin-scratch-title"
      >
        <div className={`${styles.sheet} ${isTopTier ? styles.sheetGold : ''}`}>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Close scratch card"
          >
            <X size={20} />
          </button>

          <h2 id="kickcoin-scratch-title" className={styles.title}>
            {revealed
              ? `You got ${formatCoinsLabel(awardCoins)}!`
              : "You've got a scratch card!"}
          </h2>

          <p className={styles.subtitle}>
            {revealed
              ? isUsableNow
                ? 'Ready to use on your next order!'
                : "They'll be added after delivery."
              : 'Scratch the card below to uncover your KickCoins'}
          </p>

          <div className={`${styles.cardStage} ${isTopTier ? styles.cardStageGold : ''}`}>
            <div className={styles.underlay} aria-live="polite">
              <KickCoinIcon
                size={isTopTier ? 66 : 56}
                glow={revealed && awardCoins >= 500}
                className={revealed ? styles.coinPop : undefined}
              />
              {revealed && (
                <>
                  <div className={styles.revealCoins}>
                    {displayCoins.toLocaleString('en-IN')} KickCoins
                  </div>
                  <div className={styles.revealRupees}>
                    (Rs {(displayCoins / 10).toFixed(displayCoins % 10 === 0 ? 0 : 1)})
                  </div>
                </>
              )}
            </div>

            {hasFoil && (
              <>
                <canvas
                  ref={canvasRef}
                  tabIndex={0}
                  role="button"
                  className={`${styles.canvasOverlay} ${revealed ? styles.canvasHidden : ''}`}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  onKeyDown={handleCanvasKeyDown}
                  aria-label="Scratch card surface. Drag to scratch, or press Enter to reveal."
                />
                {!revealed && <div className={styles.shineSweep} aria-hidden="true" />}
              </>
            )}
          </div>

          {error && (
            <div className={styles.errorBox} role="alert">
              {error}
            </div>
          )}

          {revealed ? (
            <div className={styles.actionsRow}>
              <Link href="/account/kickcoins" onClick={onClose} className={styles.primaryBtn}>
                View my coins
              </Link>
              <Link href="/shop" onClick={onClose} className={styles.secondaryBtn}>
                Continue shopping
              </Link>
            </div>
          ) : (
            <div className={styles.coveredFooter}>
              {error && (
                <button
                  type="button"
                  className={styles.retryBtn}
                  onClick={() => void finishReveal()}
                  disabled={loadingScratch}
                >
                  {loadingScratch ? 'Opening card...' : 'Try again'}
                </button>
              )}
              <button type="button" className={styles.textBtn} onClick={onClose}>
                Scratch later
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
