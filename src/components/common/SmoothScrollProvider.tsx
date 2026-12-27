"use client";

import { ReactNode, Suspense, useEffect, useLayoutEffect, useRef } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { followHash } from '@/lib/followHash';
import { restoreScroll } from '@/lib/restoreScroll';
import {
  currentEntryKey,
  currentUrl,
  getScrollPosition,
  saveScrollPosition,
  wasEntryShown,
} from '@/lib/scrollHistory';

export function SmoothScrollProvider({ children }: { children: ReactNode }) {
  return (
    <>
      {/* useSearchParams would otherwise stop static pages from being prerendered */}
      <Suspense fallback={null}>
        <SmoothScroll />
      </Suspense>
      {children}
    </>
  );
}

function SmoothScroll() {
  const lenisRef = useRef<Lenis | null>(null);
  /** Stops whatever is currently steering the page: a #section glide or a scroll restore */
  const stopFollowingRef = useRef<(() => void) | null>(null);
  /** The history entry whose content is on screen */
  const shownRef = useRef<{ pathname: string; url: string; entryKey: string } | null>(null);
  /** Set between a Back/Forward press and the moment its page is on screen */
  const poppedUrlRef = useRef<string | null>(null);
  const isRestoringRef = useRef(false);
  const pathname = usePathname();
  const search = useSearchParams().toString();

  useLayoutEffect(() => {
    // Disable browser scroll restoration to prevent jumping down on refresh
    if ('scrollRestoration' in history) {
      history.scrollRestoration = 'manual';
    }

    // Force scroll to top on mount
    window.scrollTo(0, 0);

    // Initialize Lenis for smooth scrolling
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      gestureOrientation: 'vertical',
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 2,
      autoResize: true,
    });

    lenisRef.current = lenis;

    let rafId: number;
    function raf(time: number) {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    }

    rafId = requestAnimationFrame(raf);

    // ResizeObserver to observe document body height changes (e.g. dynamic profile/orders data loading)
    let resizeObserver: ResizeObserver | null = null;
    if (typeof window !== 'undefined' && 'ResizeObserver' in window) {
      resizeObserver = new ResizeObserver(() => {
        lenis.resize();
      });
      if (document.body) {
        resizeObserver.observe(document.body);
      }
    }

    return () => {
      cancelAnimationFrame(rafId);
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
      lenis.destroy();
      lenisRef.current = null;
      shownRef.current = null;
    };
  }, []);

  // Remember the scroll position of the entry on screen, and notice Back / Forward
  useEffect(() => {
    const handleScroll = () => {
      if (!shownRef.current || poppedUrlRef.current !== null || isRestoringRef.current) return;
      saveScrollPosition(shownRef.current.entryKey, window.scrollY);
    };
    const handlePopState = () => {
      // Moving between #sections of one page is handled by hashchange below
      if (shownRef.current && currentUrl() !== shownRef.current.url) {
        poppedUrlRef.current = currentUrl();
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  // When the page on screen changes: Back / Forward returns to where the customer was,
  // a new page starts at its #section or at the top, and new filters keep the position.
  useLayoutEffect(() => {
    if (!lenisRef.current) return;

    const lenis = lenisRef.current;
    const previous = shownRef.current;
    const url = currentUrl();
    const entryKey = currentEntryKey();
    // The router can draw the page before `popstate` reaches the listener above, so the
    // entry itself is checked too
    const isBackOrForward =
      poppedUrlRef.current === url ||
      (previous !== null && previous.entryKey !== entryKey && wasEntryShown(entryKey));
    poppedUrlRef.current = null;
    shownRef.current = { pathname, url, entryKey };
    saveScrollPosition(entryKey, isBackOrForward ? getScrollPosition(entryKey) : window.scrollY);

    if (isBackOrForward) {
      isRestoringRef.current = true;
      const stopRestoring = restoreScroll(lenis, getScrollPosition(entryKey), () => {
        isRestoringRef.current = false;
      });
      stopFollowingRef.current = stopRestoring;
    } else if (previous?.pathname !== pathname) {
      window.scrollTo(0, 0);
      lenis.scrollTo(0, { immediate: true, force: true });
      if (window.location.hash) {
        stopFollowingRef.current = followHash(lenis, window.location.hash);
      }
    }

    const t1 = setTimeout(() => lenis.resize(), 50);
    const t2 = setTimeout(() => lenis.resize(), 200);
    const t3 = setTimeout(() => lenis.resize(), 600);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      stopFollowingRef.current?.();
      stopFollowingRef.current = null;
    };
  }, [pathname, search]);

  // Links to a #section of the current page: glide there instead of letting the router jump
  useEffect(() => {
    const trackEntry = () => {
      if (shownRef.current) shownRef.current.entryKey = currentEntryKey();
    };

    const follow = (hash: string) => {
      if (!lenisRef.current) return;
      stopFollowingRef.current?.();
      stopFollowingRef.current = followHash(lenisRef.current, hash);
    };

    const handleClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.('a');
      if (!link || !link.hash || link.target === '_blank') return;
      if (link.origin !== location.origin || link.pathname !== location.pathname) return;

      // next/link skips its own navigation once the event is prevented
      e.preventDefault();
      if (link.hash !== location.hash) history.pushState(null, '', link.hash);
      trackEntry();
      follow(link.hash);
    };

    // Browser back / forward between sections of the same page
    const handleHashChange = () => {
      // Another page's Back / Forward is on its way; its own effect takes over
      if (poppedUrlRef.current !== null) return;
      trackEntry();
      if (location.hash) {
        follow(location.hash);
      } else {
        stopFollowingRef.current?.();
        lenisRef.current?.scrollTo(0);
      }
    };

    document.addEventListener('click', handleClick, true);
    window.addEventListener('hashchange', handleHashChange);
    return () => {
      document.removeEventListener('click', handleClick, true);
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, []);

  // Keyboard navigation listener (ArrowDown, ArrowUp, PageDown, PageUp, Space, Home, End)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      if (
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.tagName === 'SELECT' ||
          (activeEl as HTMLElement).isContentEditable)
      ) {
        return;
      }

      if (!lenisRef.current) return;
      const lenis = lenisRef.current;

      const step = 100;
      const pageStep = window.innerHeight * 0.8;

      if (e.key === 'ArrowDown') {
        lenis.scrollTo(lenis.scroll + step);
      } else if (e.key === 'ArrowUp') {
        lenis.scrollTo(lenis.scroll - step);
      } else if (e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)) {
        e.preventDefault();
        lenis.scrollTo(lenis.scroll + pageStep);
      } else if (e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)) {
        e.preventDefault();
        lenis.scrollTo(lenis.scroll - pageStep);
      } else if (e.key === 'Home') {
        e.preventDefault();
        lenis.scrollTo(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        lenis.scrollTo(lenis.limit);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return null;
}
