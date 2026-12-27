"use client";

import { ReactNode, useEffect } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { getQueryClient } from '@/lib/queryClient';
import { CatalogLoader } from '@/components/common/CatalogLoader';
import { LinkWarmUp } from '@/components/common/LinkWarmUp';
import { RECENTLY_VIEWED } from '@/hooks/queries';

export function QueryProvider({ children }: { children: ReactNode }) {
  const client = getQueryClient();

  // Viewing a product changes this one list, even while no page is showing it
  useEffect(() => {
    const refresh = () => {
      client.invalidateQueries({ predicate: ({ queryKey }) => queryKey[1] === RECENTLY_VIEWED });
    };
    window.addEventListener('recently-viewed-updated', refresh);
    return () => window.removeEventListener('recently-viewed-updated', refresh);
  }, [client]);

  return (
    <QueryClientProvider client={client}>
      <CatalogLoader />
      <LinkWarmUp />
      {children}
    </QueryClientProvider>
  );
}
