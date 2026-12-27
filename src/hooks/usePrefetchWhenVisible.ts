"use client";

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef } from 'react';

/** What <Link> does by itself, for controls that open a page but are not links. */
export function usePrefetchWhenVisible<T extends Element>(href: string) {
  const router = useRouter();
  const ref = useRef<T>(null);
  const prefetch = useCallback(() => router.prefetch(href), [router, href]);

  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      prefetch();
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [prefetch]);

  return { ref, onMouseEnter: prefetch, onTouchStart: prefetch, onFocus: prefetch };
}
