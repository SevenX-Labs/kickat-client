"use client";

import { useRecentlyViewed } from '@/hooks/queries';
import type { RecentlyViewedProduct } from '@/services/userService';
import { ProductRow } from '../ProductRow';
import { mapBackendProductListToCards } from '@/types/product';
import { CatalogProduct } from '@/data/categoryData';

function toCard(item: RecentlyViewedProduct): CatalogProduct {
  return {
    id: item.id,
    name: item.name,
    price: Number(item.discountPrice ?? item.price ?? 0),
    originalPrice: item.discountPrice ? Number(item.price) : undefined,
    vipPrice: item.vipPrice ?? null,
    // The number of reviews is not saved in this browser, so show no stars
    rating: 0,
    reviewsCount: 0,
    image: item.imageUrl || '/hero-products/dog_food.png',
    mainCategory: 'Recently Viewed',
    subCategory: 'Essentials',
    brand: 'KickAt',
    tags: ['Recently Viewed'],
    badge: undefined,
    description: item.name,
  };
}

export function RecentlyViewed() {
  const { data } = useRecentlyViewed(10);
  const products = data?.products
    ? (mapBackendProductListToCards(data.products) as unknown as CatalogProduct[])
    : (data?.local ?? []).map(toCard);

  if (products.length === 0) {
    return null;
  }

  return (
    <ProductRow
      eyebrow="Recently Viewed"
      title="Pick Up Where You Left"
      subtitle="Items you recently explored on KickAt."
      products={products}
      backgroundColor="white"
      viewAllLink="/shop"
    />
  );
}
