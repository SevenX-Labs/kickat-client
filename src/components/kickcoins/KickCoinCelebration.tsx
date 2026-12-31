"use client";

import { useEffect, useMemo, useState } from 'react';
import KickCoinIcon from './KickCoinIcon';
import styles from './KickCoins.module.css';

export interface KickCoinCelebrationProps {
  coins: number;
  reducedMotion: boolean;
}

const COLORS = ['#F99205', '#FFB03A', '#FFD36E', '#111C24', '#16A34A', '#FFF5E0'];

/** Lightweight zero-dependency celebration scaled by award tier. */
export default function KickCoinCelebration({ coins, reducedMotion }: KickCoinCelebrationProps) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (reducedMotion) return;
    const t = setTimeout(() => setVisible(false), 2600);
    return () => clearTimeout(t);
  }, [reducedMotion]);

  const pieces = useMemo(() => {
    if (reducedMotion || coins < 100) return [];
    const count = coins >= 1000 ? 54 : coins >= 500 ? 34 : 18;
    return Array.from({ length: count }, (_, idx) => {
      const isPaw = coins >= 1000 && idx % 6 === 0;
      const isCoin = coins >= 1000 && idx % 5 === 0;
      return {
        id: idx,
        left: `${(idx * 97) % 100}%`,
        delay: `${((idx * 17) % 70) * 10}ms`,
        duration: `${1600 + ((idx * 31) % 900)}ms`,
        size: isPaw || isCoin ? 16 : 7 + (idx % 6),
        color: COLORS[idx % COLORS.length],
        isPaw,
        isCoin,
      };
    });
  }, [coins, reducedMotion]);

  if (!visible || pieces.length === 0) return null;

  return (
    <div className={styles.confettiLayer} aria-hidden="true">
      {pieces.map((p) =>
        p.isCoin ? (
          <div
            key={p.id}
            className={styles.confettiPiece}
            style={{
              left: p.left,
              animationDelay: p.delay,
              animationDuration: p.duration,
            }}
          >
            <KickCoinIcon size={18} />
          </div>
        ) : p.isPaw ? (
          <svg
            key={p.id}
            width={16}
            height={16}
            viewBox="0 0 24 24"
            fill="#F99205"
            className={styles.confettiPiece}
            style={{ left: p.left, animationDelay: p.delay, animationDuration: p.duration }}
          >
            <ellipse cx="12" cy="15.5" rx="4.2" ry="3.2" />
            <circle cx="7.2" cy="10.8" r="1.8" />
            <circle cx="10.4" cy="8.2" r="1.8" />
            <circle cx="13.8" cy="8.2" r="1.8" />
            <circle cx="16.9" cy="10.8" r="1.8" />
          </svg>
        ) : (
          <span
            key={p.id}
            className={styles.confettiPiece}
            style={{
              left: p.left,
              width: p.size,
              height: p.size * 0.65,
              backgroundColor: p.color,
              animationDelay: p.delay,
              animationDuration: p.duration,
            }}
          />
        ),
      )}
    </div>
  );
}

