import { Metadata } from 'next';
import { HydrationBoundary } from '@tanstack/react-query';
import { CategoryExplorer } from '@/components/shop/CategoryExplorer';
import { explorerData } from '@/server/pageData';

export const metadata: Metadata = {
  title: 'Category Explorer | KickAt',
  description: 'Explore the complete KickAt pet catalog across dogs, cats, fish, and birds.',
};

export default async function CategoryPage() {
  return (
    <HydrationBoundary state={await explorerData()}>
      <CategoryExplorer />
    </HydrationBoundary>
  );
}
