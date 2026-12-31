"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import {
  bannersService,
  isBannerInDateWindow,
  PublicBanner,
} from '@/services/bannersService';
import CouponTicketBanner from './CouponTicketBanner';
import ImageBanner from './ImageBanner';
import styles from './BannerSection.module.css';

const AUTO_SLIDE_MS = 5000;

export function BannerSection() {
  const { isAuthenticated } = useAuth();
  const [rawBanners, setRawBanners] = useState<PublicBanner[]>([]);
  const [brokenIds, setBrokenIds] = useState<Set<string>>(() => new Set());
  const [firstOrderEligible, setFirstOrderEligible] = useState<boolean>(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [pausedByUser, setPausedByUser] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(motionMq.matches);
    const onMotion = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    motionMq.addEventListener?.('change', onMotion);

    const mobileMq = window.matchMedia('(max-width: 768px)');
    setIsMobile(mobileMq.matches);
    const onMobile = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mobileMq.addEventListener?.('change', onMobile);

    return () => {
      motionMq.removeEventListener?.('change', onMotion);
      mobileMq.removeEventListener?.('change', onMobile);
    };
  }, []);

  useEffect(() => {
    const onVis = () => setTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  useEffect(() => {
    let active = true;
    bannersService
      .getPublicBanners()
      .then((res) => {
        if (!active) return;
        setRawBanners(Array.isArray(res?.banners) ? res.banners : []);
      })
      .catch(() => {
        if (active) setRawBanners([]);
      });
    return () => {
      active = false;
    };
  }, []);

  // Personal eligibility check strictly client-side (no-store) so cached homepage stays non-personal.
  useEffect(() => {
    if (!isAuthenticated) {
      setFirstOrderEligible(true);
      return;
    }
    let active = true;
    bannersService
      .getFirstOrderEligible()
      .then((eligible) => {
        if (active) setFirstOrderEligible(eligible);
      })
      .catch(() => {
        if (active) setFirstOrderEligible(true);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const visibleBanners = useMemo(() => {
    const now = Date.now();
    return rawBanners
      .filter((b) => !brokenIds.has(b.id))
      .filter((b) => isBannerInDateWindow(b, now))
      .filter((b) => {
        // Never crop desktop image into 4:3 on mobile — hide image banners without a mobile image.
        if (b.bannerKind === 'IMAGE') {
          if (!b.imageUrl) return false;
          if (isMobile && !b.mobileImageUrl) return false;
        }
        return true;
      })
      .filter((b) => {
        if (
          isAuthenticated &&
          !firstOrderEligible &&
          b.bannerKind === 'COUPON' &&
          b.coupon?.audience === 'FIRST_ORDER'
        ) {
          return false;
        }
        return true;
      })
      .slice(0, 5);
  }, [rawBanners, brokenIds, isAuthenticated, firstOrderEligible, isMobile]);

  useEffect(() => {
    if (activeIndex >= visibleBanners.length && visibleBanners.length > 0) {
      setActiveIndex(0);
    }
  }, [activeIndex, visibleBanners.length]);

  const isMulti = visibleBanners.length > 1;
  const shouldAutoPlay =
    isMulti && !pausedByUser && !hovered && !focused && !tabHidden && !reducedMotion;

  useEffect(() => {
    if (!shouldAutoPlay) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % visibleBanners.length);
    }, AUTO_SLIDE_MS);
    return () => clearInterval(timer);
  }, [shouldAutoPlay, visibleBanners.length]);

  const handleBroken = useCallback((id: string) => {
    setBrokenIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }, []);

  const goPrev = () => {
    setActiveIndex((prev) => (prev - 1 + visibleBanners.length) % visibleBanners.length);
  };

  const goNext = () => {
    setActiveIndex((prev) => (prev + 1) % visibleBanners.length);
  };

  if (visibleBanners.length === 0) return null;

  return (
    <section
      className={styles.section}
      aria-label="Featured Offers & Banners"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onKeyDown={(e) => {
        if (!isMulti) return;
        if (e.key === 'ArrowLeft') goPrev();
        if (e.key === 'ArrowRight') goNext();
      }}
    >
      <div className={styles.wrapper}>
        {isMulti && (
          <>
            <button
              type="button"
              className={`${styles.navArrow} ${styles.arrowPrev}`}
              onClick={goPrev}
              aria-label="Previous banner"
            >
              <ChevronLeft size={19} />
            </button>
            <button
              type="button"
              className={`${styles.navArrow} ${styles.arrowNext}`}
              onClick={goNext}
              aria-label="Next banner"
            >
              <ChevronRight size={19} />
            </button>
          </>
        )}

        <div
          className={styles.viewport}
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
            setHovered(true);
          }}
          onTouchEnd={(e) => {
            if (isMulti && touchStartX.current !== null) {
              const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
              const delta = endX - touchStartX.current;
              if (Math.abs(delta) > 45) {
                if (delta < 0) goNext();
                else goPrev();
              }
            }
            touchStartX.current = null;
            setHovered(false);
          }}
        >
          <div
            className={styles.track}
            style={{ transform: `translateX(-${activeIndex * 100}%)` }}
          >
            {visibleBanners.map((banner) => (
              <div key={banner.id} className={styles.slide}>
                {banner.bannerKind === 'COUPON' ? (
                  <CouponTicketBanner banner={banner} />
                ) : (
                  <ImageBanner banner={banner} onBroken={handleBroken} />
                )}
              </div>
            ))}
          </div>
        </div>

        {isMulti && (
          <div className={styles.controlsBar}>
            <div className={styles.dots} role="tablist" aria-label="Select banner">
              {visibleBanners.map((b, idx) => (
                <button
                  key={b.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === activeIndex}
                  aria-label={`Banner ${idx + 1}`}
                  className={`${styles.dot} ${idx === activeIndex ? styles.dotActive : ''}`}
                  onClick={() => setActiveIndex(idx)}
                />
              ))}
            </div>
            <button
              type="button"
              className={styles.pauseBtn}
              onClick={() => setPausedByUser((p) => !p)}
              aria-label={pausedByUser ? 'Play banner rotation' : 'Pause banner rotation'}
            >
              {pausedByUser ? <Play size={10} /> : <Pause size={10} />}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
