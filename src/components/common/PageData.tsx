"use client";

import { useState, type ReactNode } from 'react';
import { HydrationBoundary, QueryClient, dehydrate } from '@tanstack/react-query';

export type PageDataEntry = [key: readonly unknown[], data: unknown];

/**
 * Hands the data of a ready-made page to TanStack Query, which then does not load it again.
 *
 * The time is added here, in the browser, and never on the server: a page that is refreshed
 * without a change must stay exactly the same, or Vercel counts it as a newly written page.
 */
export function PageData({ entries, children }: { entries: PageDataEntry[]; children: ReactNode }) {
  const [state] = useState(() => {
    const client = new QueryClient();
    for (const [key, data] of entries) client.setQueryData(key, data);
    return dehydrate(client);
  });

  return <HydrationBoundary state={state}>{children}</HydrationBoundary>;
}
