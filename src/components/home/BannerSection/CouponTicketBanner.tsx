"use client";

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Copy } from 'lucide-react';
import type { PublicBanner } from '@/services/bannersService';
import { deriveAvifUrl, isSafeLink, toRupeeSymbol } from '@/services/bannersService';
import styles from './BannerSection.module.css';

interface CouponTicketBannerProps {
  banner: PublicBanner;
  isFirst?: boolean;
}

function buildOfferSummary(coupon: NonNullable<PublicBanner['coupon']>): string | null {
  const parts: string[] = [];
  if (Array.isArray(coupon.conditions) && coupon.conditions.length > 0) {
    const first = toRupeeSymbol(coupon.conditions[0]).trim();
    if (first) {
      let formatted = first.charAt(0).toUpperCase() + first.slice(1);
      // e.g. "Up to ₹50" -> "Up to ₹50 off"
      if (/^up to ₹[\d,.]+$/i.test(formatted)) {
        formatted += ' off';
      }
      parts.push(formatted);
    }
    for (let i = 1; i < coupon.conditions.length; i++) {
      const extra = toRupeeSymbol(coupon.conditions[i]).trim();
      if (extra) parts.push(extra);
    }
  }
  if (coupon.autoApply) {
    parts.push(parts.length > 0 ? 'applied automatically' : 'Applied automatically at checkout');
  }
  return parts.length > 0 ? parts.join(', ') : null;
}

function GiftPawIllustration() {
  return (
    <svg
      viewBox="0 0 180 180"
      className={styles.fallbackIllustration}
      aria-hidden="true"
    >
      {/* Gift box body */}
      <rect x="36" y="76" width="108" height="82" rx="14" fill="currentColor" fillOpacity="0.92" />
      <rect x="28" y="60" width="124" height="24" rx="8" fill="currentColor" />
      {/* Ribbon cross */}
      <rect x="81" y="60" width="18" height="98" fill="#F99205" />
      {/* Ribbon bow */}
      <path d="M90 60c-16-24-40-20-34-4 4 10 22 9 34 4z" fill="#FFB84D" />
      <path d="M90 60c16-24 40-20 34-4-4 10-22 9-34 4z" fill="#FFB84D" />
      {/* Paw emblem on gift */}
      <g fill="#F99205" transform="translate(90 120) scale(0.85)">
        <circle cx="-18" cy="-12" r="7" />
        <circle cx="-6" cy="-21" r="7" />
        <circle cx="8" cy="-21" r="7" />
        <circle cx="20" cy="-12" r="7" />
        <path d="M1 0c-11 0-18 8-18 17 0 6 5 11 11 11 3 0 5-2 7-2s4 2 7 2c6 0 11-5 11-11 0-9-7-17-18-17z" />
      </g>
    </svg>
  );
}

export default function CouponTicketBanner({ banner, isFirst = false }: CouponTicketBannerProps) {
  const [copied, setCopied] = useState(false);
  const [imgStage, setImgStage] = useState<'CUSTOM' | 'PET' | 'SVG'>(
    banner.imageUrl ? 'CUSTOM' : 'PET',
  );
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

  const eyebrowLabel =
    banner.heading?.trim() ||
    (coupon.audience === 'FIRST_ORDER' ? 'First Order Offer' : 'Special Offer');
  const discountLabel = toRupeeSymbol(coupon.discountText);
  const offerSubtitle = coupon.audienceText
    ? `on ${toRupeeSymbol(coupon.audienceText)}`
    : toRupeeSymbol(coupon.title);
  const summaryLine = buildOfferSummary(coupon);

  const hintText = `${banner.heading || ''} ${coupon.title || ''}`.toLowerCase();
  const defaultPetCutout =
    hintText.includes('cat') || hintText.includes('kitten')
      ? '/category-images/cutouts/cat-portrait.webp'
      : '/category-images/cutouts/dog-portrait.webp';

  const activeImageSrc =
    imgStage === 'CUSTOM' && banner.imageUrl
      ? banner.imageUrl
      : imgStage === 'PET'
        ? defaultPetCutout
        : null;
  const activeAvif = imgStage === 'CUSTOM' ? deriveAvifUrl(activeImageSrc) : null;

  const isLongCode = coupon.code.length > 11;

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
      {/* Subtle decorative shapes: 2 soft blobs + max 2 large faint paws (no repeating grid) */}
      <div className={styles.decorBlobOne} aria-hidden="true" />
      <div className={styles.decorBlobTwo} aria-hidden="true" />

      <svg className={styles.decorPawOne} viewBox="0 0 120 120" aria-hidden="true">
        <g fill="currentColor">
          <ellipse cx="32" cy="40" rx="11" ry="14" transform="rotate(-18 32 40)" />
          <ellipse cx="52" cy="26" rx="10" ry="14" transform="rotate(-5 52 26)" />
          <ellipse cx="74" cy="28" rx="10" ry="14" transform="rotate(8 74 28)" />
          <ellipse cx="92" cy="44" rx="11" ry="14" transform="rotate(20 92 44)" />
          <path d="M60 48c-18 0-30 12-30 28 0 12 10 20 20 20 5 0 7-3 10-3s5 3 10 3c10 0 20-8 20-20 0-16-12-28-30-28z" />
        </g>
      </svg>
      <svg className={styles.decorPawTwo} viewBox="0 0 120 120" aria-hidden="true">
        <g fill="currentColor">
          <ellipse cx="32" cy="40" rx="11" ry="14" transform="rotate(-18 32 40)" />
          <ellipse cx="52" cy="26" rx="10" ry="14" transform="rotate(-5 52 26)" />
          <ellipse cx="74" cy="28" rx="10" ry="14" transform="rotate(8 74 28)" />
          <ellipse cx="92" cy="44" rx="11" ry="14" transform="rotate(20 92 44)" />
          <path d="M60 48c-18 0-30 12-30 28 0 12 10 20 20 20 5 0 7-3 10-3s5 3 10 3c10 0 20-8 20-20 0-16-12-28-30-28z" />
        </g>
      </svg>

      {/* LEFT (42% desktop) */}
      <div className={styles.ticketLeft}>
        <span className={styles.eyebrow}>{eyebrowLabel}</span>
        <p className={styles.discountHero}>{discountLabel}</p>
        <p className={styles.offerLine}>{offerSubtitle}</p>
        {summaryLine && <p className={styles.summaryLine}>{summaryLine}</p>}
      </div>

      {/* MIDDLE (28% desktop): soft light circle + pet/product standing on bottom edge */}
      <div className={styles.ticketMiddle}>
        <div className={styles.petHalo} aria-hidden="true" />
        {activeImageSrc ? (
          <picture className={styles.petPicture}>
            {activeAvif && <source srcSet={activeAvif} type="image/avif" />}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activeImageSrc}
              alt={banner.imageAlt || banner.heading || coupon.title}
              width={320}
              height={320}
              loading={isFirst ? 'eager' : 'lazy'}
              fetchPriority={isFirst ? 'high' : 'auto'}
              decoding={isFirst ? 'sync' : 'async'}
              className={styles.petImage}
              onError={() =>
                setImgStage((prev) => (prev === 'CUSTOM' ? 'PET' : 'SVG'))
              }
            />
          </picture>
        ) : (
          <GiftPawIllustration />
        )}
      </div>

      {/* Ticket perforated divider with notches matching #fffdf9 page background */}
      <div className={styles.ticketDivider} aria-hidden="true">
        <span className={styles.dashedLine} />
      </div>

      {/* RIGHT (30% desktop): ticket stub */}
      <div className={styles.ticketRight}>
        <div className={styles.stubCodeGroup}>
          <span className={styles.useCodeLabel}>USE CODE</span>
          <div className={`${styles.codeBox} ${isLongCode ? styles.codeBoxLong : ''}`}>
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
        </div>

        <div className={styles.stubActionGroup}>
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
            <span className={styles.endDate}>{toRupeeSymbol(coupon.endDateText)}</span>
          )}
        </div>
      </div>
    </div>
  );
}
