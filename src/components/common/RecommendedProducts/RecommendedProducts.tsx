"use client";

import { useRecommendedProducts } from '@/hooks/queries';
import { ProductRow } from '../ProductRow';
import { mapBackendProductListToCards } from '@/types/product';
import { CatalogProduct } from '@/data/categoryData';

export function RecommendedProducts() {
  const { data } = useRecommendedProducts(8);
  const products = mapBackendProductListToCards(data?.products ?? []) as unknown as CatalogProduct[];
  const personalized = Boolean(data?.personalized);

  if (products.length === 0) {
    return null;
  }

  return (
    <ProductRow
      eyebrow={personalized ? "For You" : "Trending Picks"}
      title={personalized ? "Suggested for You" : "Popular Picks"}
      subtitle={
        personalized
          ? "Curated recommendations based on your pet's tastes and activity."
          : "Top trending choices loved by pet parents across KickAt."
      }
      products={products}
      backgroundColor="cream"
      viewAllLink="/shop"
    />
  );
}
