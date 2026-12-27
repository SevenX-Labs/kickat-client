import { Metadata } from 'next';
import { PageData } from '@/components/common/PageData';
import { CategoryExplorer } from '@/components/shop/CategoryExplorer';
import { explorerData } from '@/server/pageData';

export const metadata: Metadata = {
  title: 'Categories & Shop | KickAt',
  description: 'Browse all pet categories, subcategories, top rated products, and filter by size, tags, or colors.',
};

export default async function CategoriesPage() {
  return (
    <PageData entries={await explorerData()}>
      <CategoryExplorer />
    </PageData>
  );
}
