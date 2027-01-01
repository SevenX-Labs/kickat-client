"use client";

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { PublicBanner } from '@/services/bannersService';
import { deriveAvifUrl, isSafeLink, toRupeeSymbol } from '@/services/bannersService';
import styles from './BannerSection.module.css';

interface ImageBannerProps {
  banner: PublicBanner;
  onBroken: (id: string) => void;
  isFirst?: boolean;
}

export default function ImageBanner({ banner, onBroken, isFirst = false }: ImageBannerProps) {
  const desktopSrc = banner.imageUrl || banner.mobileImageUrl;
  const mobileSrc = banner.mobileImageUrl || desktopSrc;
  if (!desktopSrc) return null;

  const desktopAvif = deriveAvifUrl(desktopSrc);
  const mobileAvif = mobileSrc !== desktopSrc ? deriveAvifUrl(mobileSrc) : null;
  const href = isSafeLink(banner.linkUrl) ? banner.linkUrl! : '/shop';
  const isExternal = href.startsWith('https://');
  const alt = banner.imageAlt || banner.heading || 'KickAt promotional banner';

  const alignClass =
    banner.textAlign === 'CENTER'
      ? styles.alignCenter
      : banner.textAlign === 'RIGHT'
        ? styles.alignRight
        : styles.alignLeft;

  const toneClass = banner.textTone === 'DARK' ? styles.toneDark : styles.toneLight;

  const shadeClass =
    banner.textTone === 'DARK'
      ? banner.textAlign === 'CENTER'
        ? styles.overlayShadeLightBgCenter
        : banner.textAlign === 'RIGHT'
          ? styles.overlayShadeLightBgRight
          : styles.overlayShadeLightBg
      : banner.textAlign === 'CENTER'
        ? styles.overlayShadeCenter
        : banner.textAlign === 'RIGHT'
          ? styles.overlayShadeRight
          : styles.overlayShadeLeft;

  const hasText = !banner.imageOnly && (banner.heading || banner.subtext || banner.buttonText);

  const inner = (
    <>
      <picture className={styles.bannerPicture}>
        {mobileSrc && mobileAvif && (
          <source media="(max-width: 768px)" srcSet={mobileAvif} type="image/avif" />
        )}
        {mobileSrc && <source media="(max-width: 768px)" srcSet={mobileSrc} />}
        {desktopAvif && <source srcSet={desktopAvif} type="image/avif" />}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={desktopSrc}
          alt={alt}
          width={1920}
          height={640}
          loading={isFirst ? 'eager' : 'lazy'}
          fetchPriority={isFirst ? 'high' : 'auto'}
          decoding={isFirst ? 'sync' : 'async'}
          className={styles.bannerImg}
          onError={() => onBroken(banner.id)}
        />
      </picture>

      {hasText && (
        <>
          <div className={shadeClass} aria-hidden="true" />
          <div className={`${styles.imageContent} ${alignClass} ${toneClass}`}>
            {banner.heading && (
              <h2 className={styles.imgHeading}>{toRupeeSymbol(banner.heading)}</h2>
            )}
            {banner.subtext && (
              <p className={styles.imgSubtext}>{toRupeeSymbol(banner.subtext)}</p>
            )}
            {banner.buttonText && (
              <span className={styles.imgCta}>
                {toRupeeSymbol(banner.buttonText)}
                <ArrowRight size={15} />
              </span>
            )}
          </div>
        </>
      )}
    </>
  );

  if (isExternal) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={styles.imageBanner}
        aria-label={alt}
      >
        {inner}
      </a>
    );
  }

  return (
    <Link href={href} className={styles.imageBanner} aria-label={alt}>
      {inner}
    </Link>
  );
}
