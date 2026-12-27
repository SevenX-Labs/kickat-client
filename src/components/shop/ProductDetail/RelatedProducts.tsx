"use client";

import Link from 'next/link';
import { ArrowRight, Sparkles } from 'lucide-react';
import ProductCard from '@/components/common/ProductCard/ProductCard';
import { Skeleton } from '@/components/ui/Skeleton';
import { useProductRow, useRelatedProducts } from '@/hooks/queries';
import { RELATED_LIMIT } from '@/lib/queryKeys';
import { mapBackendProductListToCards, type ProductCardData } from '@/types/product';
import styles from './RelatedProducts.module.css';
import { Product } from './ProductDetail';

interface RelatedProductsProps {
  currentProduct?: Product;
}

function dedupeCards(cards: ProductCardData[]): ProductCardData[] {
  const seen = new Set<string>();
  return cards.filter((c) => {
    if (!c || !c.id) return false;
    const key = c.variantId
      ? `${c.id}-${c.variantId}`
      : `${c.id}-${(c.variantName || c.name || 'base').trim().toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function RelatedProducts({ currentProduct }: RelatedProductsProps) {
  const currentId = currentProduct?.id;
  // Product page: related products. Cart page: what is trending.
  const relatedQuery = useRelatedProducts(currentId, RELATED_LIMIT);
  const trendingQuery = useProductRow('trending', 6, !currentId);
  const { data = [], isPending: loading } = currentId ? relatedQuery : trendingQuery;

  const others = data.filter((p) => p.id !== currentId);
  const related = dedupeCards(mapBackendProductListToCards(others)).slice(0, 4);

  if (!loading && related.length === 0) {
    return null;
  }

  return (
    <div className={styles.relatedProductsWrapper}>
      <div className={styles.relatedProductsHeader}>
        <div className={styles.headerLeft}>
          <span className={styles.eyebrow}>
            <Sparkles size={13} />
            {currentProduct?.id ? "Similar Essentials" : "Curated for You"}
          </span>
          <h2 className={styles.relatedProductsTitle}>
            {currentProduct?.id ? "You May Also Like" : "Recommended for your Cart"}
          </h2>
          <p className={styles.subtitle}>
            Popular veterinarian-approved treats, formulas, and grooming care.
          </p>
        </div>
        <Link href="/categories" className={styles.viewAllOrangeLink}>
          <span>View All Products</span>
          <ArrowRight size={15} />
        </Link>
      </div>

      <div className={styles.relatedProductsGrid}>
        {loading && related.length === 0
          ? Array.from({ length: 4 }, (_, i) => (
              <div key={i} className={styles.skeletonCard} aria-hidden="true">
                <Skeleton className={styles.skeletonImage} />
                <Skeleton className={styles.skeletonTitle} />
                <Skeleton className={styles.skeletonPrice} />
              </div>
            ))
          : related.map((prod) => (
              <ProductCard
                key={prod.variantId ? `${prod.id}-${prod.variantId}` : prod.id}
                product={prod}
                layout="grid"
              />
            ))}
      </div>
    </div>
  );
}
