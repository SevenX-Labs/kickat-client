"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import SafeImage from '@/components/ui/SafeImage';
import { Skeleton } from '@/components/ui/Skeleton';
import { categoryService } from '@/services/categoryService';
import { Category, CategorySummary } from '@/types/category';
import { getCategoryDisplayName, MAIN_CATEGORY_FALLBACKS } from './categoryDisplay';
import styles from './ShopByCategory.module.css';

const TILE_SIZES = '(max-width: 639px) 33vw, (max-width: 1023px) 25vw, 220px';

export function ShopByCategory() {
  // null while loading; empty if the catalog could not be loaded
  const [mainCategories, setMainCategories] = useState<Category[] | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  // Per main category; null means its counts could not be loaded
  const [summaries, setSummaries] = useState<
    Record<string, Record<string, CategorySummary> | null>
  >({});

  useEffect(() => {
    let isMounted = true;
    categoryService
      .getCategoryTree()
      .then((res) => {
        if (isMounted) setMainCategories(res.categories ?? []);
      })
      .catch((err) => {
        console.warn('Failed to load categories:', err);
        if (isMounted) setMainCategories([]);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const active =
    mainCategories?.find((c) => c.slug === selectedSlug) ?? mainCategories?.[0] ?? null;
  const activeSlug = active?.slug;
  const activeSummary = activeSlug ? summaries[activeSlug] : undefined;
  const needsSummary = activeSlug !== undefined && activeSummary === undefined;

  useEffect(() => {
    if (!activeSlug || !needsSummary) return;
    let isMounted = true;
    categoryService
      .getSubcategorySummaries(activeSlug)
      .catch((err) => {
        console.warn('Failed to load category counts:', err);
        return null;
      })
      .then((summary) => {
        if (isMounted) setSummaries((prev) => ({ ...prev, [activeSlug]: summary }));
      });
    return () => {
      isMounted = false;
    };
  }, [activeSlug, needsSummary]);

  return (
    <section className={styles.section} aria-labelledby="shop-by-category-title">
      <div className={styles.container}>
        <div className={styles.header}>
          <div>
            <span className={styles.eyebrow}>Browse by companion</span>
            <h2 id="shop-by-category-title" className={styles.title}>Shop by Category</h2>
          </div>
          <Link href={active ? `/category/${active.slug}` : '/category'} className={styles.viewAll}>
            {active ? `View all ${getCategoryDisplayName(active)}` : 'View all categories'}
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>

        {mainCategories && mainCategories.length > 0 && (
          <div className={styles.tabs} role="group" aria-label="Choose a pet">
            {mainCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                aria-pressed={cat.slug === activeSlug}
                onClick={() => setSelectedSlug(cat.slug)}
                className={styles.tab}
              >
                <span className={styles.tabImage}>
                  <SafeImage
                    src={cat.imageUrl}
                    fallbackSrc={MAIN_CATEGORY_FALLBACKS.find((f) => f.slug === cat.slug)?.image}
                    alt=""
                    fill
                    sizes="36px"
                  />
                </span>
                {getCategoryDisplayName(cat)}
              </button>
            ))}
          </div>
        )}

        {mainCategories === null ? (
          <div role="status" aria-label="Loading categories">
            <Skeleton className={styles.tabsSkeleton} />
            <div className={styles.grid}>
              {Array.from({ length: 10 }, (_, i) => (
                <div key={i} className={styles.card}>
                  <Skeleton className={styles.imageSkeleton} />
                  <Skeleton className={styles.textSkeleton} />
                </div>
              ))}
            </div>
          </div>
        ) : active ? (
          <div key={active.slug} className={styles.grid}>
            {(active.children ?? []).map((sub) => {
              const summary = activeSummary?.[sub.slug];
              const isEmpty = Boolean(activeSummary) && !summary;
              const name = getCategoryDisplayName(sub);

              const content = (
                <>
                  <span className={styles.imageWrapper}>
                    <SafeImage
                      src={sub.imageUrl || summary?.imageUrl}
                      fallbackSrc={summary?.imageUrl ?? undefined}
                      categoryName={sub.name}
                      alt=""
                      fill
                      sizes={TILE_SIZES}
                      className={styles.image}
                    />
                  </span>
                  <span className={styles.label}>
                    <span className={styles.cardName}>{name}</span>
                    <span className={styles.itemCount}>
                      {summary && `${summary.count} ${summary.count === 1 ? 'product' : 'products'}`}
                      {isEmpty && 'Coming soon'}
                    </span>
                  </span>
                </>
              );

              return isEmpty ? (
                <div key={sub.id} className={`${styles.card} ${styles.cardEmpty}`}>
                  {content}
                </div>
              ) : (
                <Link
                  key={sub.id}
                  href={`/category/${active.slug}/${sub.slug}`}
                  className={styles.card}
                >
                  {content}
                </Link>
              );
            })}
          </div>
        ) : (
          <div className={styles.grid}>
            {MAIN_CATEGORY_FALLBACKS.map((cat) => (
              <Link key={cat.slug} href={`/category/${cat.slug}`} className={styles.card}>
                <span className={styles.imageWrapper}>
                  <SafeImage src={cat.image} alt="" fill sizes={TILE_SIZES} className={styles.image} />
                </span>
                <span className={styles.label}>
                  <span className={styles.cardName}>{cat.name}</span>
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
