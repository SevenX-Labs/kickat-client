import { Metadata } from 'next';
import { PageData } from '@/components/common/PageData';
import { notFound } from 'next/navigation';
import { CategoryExplorer } from '@/components/shop/CategoryExplorer';
import { mainCategoryData, mainCategoryParams } from '@/server/pageData';
import { loadCategory } from '@/server/publicApi';

interface PageProps {
  params: Promise<{
    categorySlug: string;
  }>;
}

/** Made ready in advance; any other address on its first visit */
export function generateStaticParams() {
  return mainCategoryParams();
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { categorySlug } = await params;
  const category = await loadCategory(categorySlug);
  if (category) {
    return {
      title: `${category.name} Categories | KickAt`,
      description: `Shop premium ${category.name.toLowerCase()} essentials and products at KickAt.`,
    };
  }

  const formattedName = categorySlug.charAt(0).toUpperCase() + categorySlug.slice(1);
  return {
    title: `${formattedName} Categories | KickAt`,
    description: `Shop premium ${categorySlug} products and essentials at KickAt.`,
  };
}

export default async function CategoryPage({ params }: PageProps) {
  const { categorySlug } = await params;

  const data = await mainCategoryData(categorySlug);
  if (!data) notFound();

  return (
    <PageData entries={data}>
      <CategoryExplorer initialMainCat={categorySlug} />
    </PageData>
  );
}
