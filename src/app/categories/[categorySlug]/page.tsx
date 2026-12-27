import { Metadata } from 'next';
import { HydrationBoundary } from '@tanstack/react-query';
import { CategoryExplorer } from '@/components/shop/CategoryExplorer';
import { explorerData } from '@/server/pageData';
import { loadCategory } from '@/server/publicApi';

interface PageProps {
  params: Promise<{
    categorySlug: string;
  }>;
}

/** Same pages as /category/...; each is made on its first visit */
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { categorySlug } = await params;
  const category = await loadCategory(categorySlug);
  if (category) {
    return {
      title: `${category.name} Categories | KickAt`,
      description: `Browse all categories and products for ${category.name.toLowerCase()}.`,
    };
  }

  const formattedName = categorySlug.charAt(0).toUpperCase() + categorySlug.slice(1);
  return {
    title: `${formattedName} Categories | KickAt`,
    description: `Browse all categories and top rated products for ${categorySlug}.`,
  };
}

export default async function CategoryExplorerCategoryPage({ params }: PageProps) {
  const { categorySlug } = await params;

  return (
    <HydrationBoundary state={await explorerData(categorySlug)}>
      <CategoryExplorer initialMainCat={categorySlug} />
    </HydrationBoundary>
  );
}
