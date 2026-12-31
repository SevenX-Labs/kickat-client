"use client";

import { useId } from 'react';

export interface KickCoinIconProps {
  size?: number;
  className?: string;
  glow?: boolean;
}

/** Original KickCoin emblem: layered orange-gold coin with a clean paw mark. */
export default function KickCoinIcon({ size = 24, className, glow = false }: KickCoinIconProps) {
  const uid = useId().replace(/:/g, '');
  const rimId = `kc-rim-${uid}`;
  const faceId = `kc-face-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      style={glow ? { filter: 'drop-shadow(0 0 12px rgba(249, 146, 5, 0.55))' } : undefined}
    >
      <defs>
        <linearGradient id={rimId} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFD36E" />
          <stop offset="48%" stopColor="#F99205" />
          <stop offset="100%" stopColor="#C96400" />
        </linearGradient>
        <linearGradient id={faceId} x1="14" y1="12" x2="50" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFE8A3" />
          <stop offset="40%" stopColor="#FFB03A" />
          <stop offset="100%" stopColor="#E67900" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${rimId})`} stroke="#A94F00" strokeWidth="1.5" />
      <circle cx="32" cy="32" r="24" fill={`url(#${faceId})`} stroke="#FFE9AC" strokeWidth="1.5" />
      <path d="M18 22C22 15 30 11 38 12" stroke="rgba(255,255,255,0.65)" strokeWidth="2.5" strokeLinecap="round" />
      {/* Paw mark */}
      <ellipse cx="32" cy="38.5" rx="8.5" ry="6.8" fill="#FFF7E4" />
      <ellipse cx="22.5" cy="29.5" rx="3.3" ry="4.2" transform="rotate(-18 22.5 29.5)" fill="#FFF7E4" />
      <ellipse cx="28.8" cy="24.2" rx="3.2" ry="4.3" transform="rotate(-6 28.8 24.2)" fill="#FFF7E4" />
      <ellipse cx="35.6" cy="24.2" rx="3.2" ry="4.3" transform="rotate(6 35.6 24.2)" fill="#FFF7E4" />
      <ellipse cx="41.7" cy="29.5" rx="3.3" ry="4.2" transform="rotate(18 41.7 29.5)" fill="#FFF7E4" />
    </svg>
  );
}

