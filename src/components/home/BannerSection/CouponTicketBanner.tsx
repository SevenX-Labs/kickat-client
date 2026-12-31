"use client";

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Copy, Sparkles } from 'lucide-react';
import type { PublicBanner } from '@/services/bannersService';
import { deriveAvifUrl, isSafeLink } from '@/services/bannersService';
import styles from './BannerSection.module.css';

interface CouponTicketBannerProps {
  banner: PublicBanner;
}

export default function CouponTicketBanner({ banner }: CouponTicketBannerProps) {
  const [copied, setCopied] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const coupon = banner.coupon;
  if (!coupon) return null;

  const themeClass =
    banner.theme === 'CREAM'
      ? styles.ticketCream
      : banner.theme === 'NAVY'
        ? styles.ticketNavy
        : styles.ticketOrange;

  const href = isSafeLink(banner.linkUrl) ? banner.linkUrl! : '/shop';
  const isExternal = href.startsWith('https://');
  const avifUrl = deriveAvifUrl(banner.imageUrl);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(coupon.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = coupon.code;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className={`${styles.ticket} ${themeClass}`}>
      {/* Soft paw pattern SVG */}
      <svg className={styles.pawPattern} aria-hidden="true" width="100%" height="100%">
        <defs>
          <pattern id={`paw-pat-${banner.id}`} width="84" height="84" patternUnits="userSpaceOnUse">
            <g fill="currentColor" transform="translate(16 14) rotate(-18) scale(0.9)">
              <circle cx="8" cy="10" r="3" />
              <circle cx="15" cy="6" r="3.2" />
              <circle cx="22" cy="6" r="3.2" />
              <circle cx="29" cy="10" r="3" />
              <path d="M18.5 12c-5 0-8.5 4-8.5 8.5 0 3.2 2.5 5.8 5.8 5.8 1.4 0 1.9-.7 2.7-.7s1.3.7 2.7.7c3.3 0 5.8-2.6 5.8-5.8 0-4.5-3.5-8.5-8.5-8.5z" />
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#paw-pat-${banner.id})`} />
      </svg>

      <div className={styles.shine} aria-hidden="true" />

      <div className={styles.ticketLeft}>
        <div className={styles.ticketCopy}>
          {banner.heading ? (
            <span className={styles.eyebrow}>{banner.heading}</span>
          ) : coupon.audience === 'FIRST_ORDER' ? (
            <span className={styles.eyebrow}>First Order Offer</span>
          ) : (
            <span className={styles.eyebrow}>Special Offer</span>
          )}

          <p className={styles.discountHero}>{coupon.discountText}</p>
          <p className={styles.offerLine}>
            {coupon.audienceText ? `on ${coupon.audienceText}` : coupon.title}
          </p>

          {(coupon.conditions.length > 0 || coupon.autoApplyText) && (
            <div className={styles.conditionRow}>
              {coupon.conditions.map((cond, idx) => (
                <span key={idx}>{cond}</span>
              ))}
              {coupon.autoApplyText && (
                <span className={styles.autoApplyTag}>
                  <Sparkles size={12} />
                  {coupon.autoApplyText}
                </span>
              )}
            </div>
          )}
        </div>

        {banner.imageUrl && !imgFailed && (
          <div className={styles.ticketImageWrap}>
            <picture style={{ display: 'contents' }}>
              {avifUrl && <source srcSet={avifUrl} type="image/avif" />}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={banner.imageUrl}
                alt={banner.imageAlt || banner.heading || coupon.title}
                width={196}
                height={196}
                loading="lazy"
                decoding="async"
                className={styles.ticketImage}
                onError={() => setImgFailed(true)}
              />
            </picture>
          </div>
        )}
      </div>

      <div className={styles.ticketDivider} aria-hidden="true">
        <span className={styles.dashedLine} />
      </div>

      <div className={styles.ticketRight}>
        <div className={styles.codeBox}>
          <span className={styles.codeText}>{coupon.code}</span>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className={`${styles.copyBtn} ${copied ? styles.copyBtnDone : ''}`}
            aria-label={`Copy coupon code ${coupon.code}`}
          >
            {copied ? (
              <>
                <Check size={13} strokeWidth={2.8} />
                Copied!
              </>
            ) : (
              <>
                <Copy size={13} />
                Copy
              </>
            )}
          </button>
        </div>

        {isExternal ? (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.shopCta}
          >
            {banner.buttonText || 'Shop Now'}
            <ArrowRight size={15} />
          </a>
        ) : (
          <Link href={href} className={styles.shopCta}>
            {banner.buttonText || 'Shop Now'}
            <ArrowRight size={15} />
          </Link>
        )}

        {coupon.endDateText && (
          <span className={styles.endDate}>{coupon.endDateText}</span>
        )}
      </div>
    </div>
  );
}
