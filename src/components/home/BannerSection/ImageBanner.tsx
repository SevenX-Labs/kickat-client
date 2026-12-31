"use client";

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { PublicBanner } from '@/services/bannersService';
import { deriveAvifUrl, isSafeLink } from '@/services/bannersService';
import styles from './BannerSection.module.css';

interface ImageBannerProps {
  banner: PublicBanner;
  onBroken: (id: string) => void;
}

export default function ImageBanner({ banner, onBroken }: ImageBannerProps) {
  const desktopSrc = banner.imageUrl || banner.mobileImageUrl;
  const hasDistinctMobile = Boolean(
    banner.mobileImageUrl && banner.imageUrl && banner.mobileImageUrl !== banner.imageUrl,
  );
  const mobileSrc = hasDistinctMobile ? banner.mobileImageUrl : desktopSrc;
  if (!desktopSrc) return null;

  const desktopAvif = deriveAvifUrl(desktopSrc);
  const mobileAvif = hasDistinctMobile ? deriveAvifUrl(mobileSrc) : null;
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
  // Single-image Image-Only banners use a blurred ambient fill + object-contain foreground
  // so 100% of baked-in artwork and text stays visible on desktop, tablet, and 360px mobile.
  const useSmartContain = Boolean(banner.imageOnly && !hasDistinctMobile);

  const inner = (
    <>
      {useSmartContain && (
        <>
          <picture className={styles.bannerBackdropPicture} aria-hidden="true">
            {desktopAvif && <source srcSet={desktopAvif} type="image/avif" />}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={desktopSrc}
              alt=""
              loading="lazy"
              decoding="async"
              className={styles.bannerImgBackdrop}
            />
          </picture>
          <div className={styles.bannerBackdropTint} aria-hidden="true" />
        </>
      )}

      <picture
        className={`${styles.bannerPicture} ${useSmartContain ? styles.bannerPictureContain : ''}`}
      >
        {hasDistinctMobile && mobileAvif && (
          <source media="(max-width: 768px)" srcSet={mobileAvif} type="image/avif" />
        )}
        {hasDistinctMobile && mobileSrc && (
          <source media="(max-width: 768px)" srcSet={mobileSrc} />
        )}
        {desktopAvif && <source srcSet={desktopAvif} type="image/avif" />}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={desktopSrc}
          alt={alt}
          width={1440}
          height={320}
          loading="lazy"
          decoding="async"
          className={useSmartContain ? styles.bannerImgContain : styles.bannerImg}
          onError={() => onBroken(banner.id)}
        />
      </picture>

      {hasText && (
        <>
          <div className={shadeClass} aria-hidden="true" />
          <div className={`${styles.imageContent} ${alignClass} ${toneClass}`}>
            {banner.heading && <h2 className={styles.imgHeading}>{banner.heading}</h2>}
            {banner.subtext && <p className={styles.imgSubtext}>{banner.subtext}</p>}
            {banner.buttonText && (
              <span className={styles.imgCta}>
                {banner.buttonText}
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
