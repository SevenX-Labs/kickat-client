"use client";

import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { loadCatalog } from '@/lib/catalog';

/** For Safari, which cannot tell when it is idle */
const FALLBACK_DELAY_MS = 2_000;

/** Loads the catalogue once the page has loaded and the browser has nothing else to do. */
export function CatalogLoader() {
  const client = useQueryClient();

  useEffect(() => {
    let cancel = () => {};
    const whenIdle = () => {
      const load = () => void loadCatalog(client);
      if (typeof window.requestIdleCallback === 'function') {
        const id = window.requestIdleCallback(load);
        cancel = () => window.cancelIdleCallback(id);
      } else {
        const id = setTimeout(load, FALLBACK_DELAY_MS);
        cancel = () => clearTimeout(id);
      }
    };
    if (document.readyState === 'complete') whenIdle();
    else window.addEventListener('load', whenIdle, { once: true });

    return () => {
      window.removeEventListener('load', whenIdle);
      cancel();
    };
  }, [client]);

  return null;
}
