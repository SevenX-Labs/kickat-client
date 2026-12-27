import { Metadata } from 'next';
import { HydrationBoundary } from '@tanstack/react-query';
import { notFound } from 'next/navigation';
import { CategoryListing } from '@/components/category/CategoryListing';
import { subcategoryData, subcategoryParams } from '@/server/pageData';
import { loadCategory } from '@/server/publicApi';

interface PageProps {
  params: Promise<{
    categorySlug: string;
    subcategorySlug: string;
  }>;
}

/** Made ready in advance; any other address on its first visit */
export function generateStaticParams() {
  return subcategoryParams();
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { categorySlug, subcategorySlug } = await params;
  const category = await loadCategory(subcategorySlug);
  if (category) {
    return {
      title: `${category.name} | KickAt`,
      description: `Shop premium ${category.name.toLowerCase()} products at KickAt.`,
    };
  }

  const formattedSub = subcategorySlug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  const formattedCat = categorySlug.charAt(0).toUpperCase() + categorySlug.slice(1);
  return {
    title: `${formattedSub} - ${formattedCat} | KickAt`,
    description: `Shop ${formattedSub} for ${formattedCat} at KickAt.`,
  };
}

export default async function SubCategoryProductPage({ params }: PageProps) {
  const { categorySlug, subcategorySlug } = await params;

  const data = await subcategoryData(categorySlug, subcategorySlug);
  if (!data) notFound();

  return (
    <HydrationBoundary state={data}>
      <CategoryListing categorySlug={categorySlug} subcategorySlug={subcategorySlug} />
    </HydrationBoundary>
  );
}
