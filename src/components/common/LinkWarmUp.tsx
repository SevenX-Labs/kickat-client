"use client";

import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { getCatalog, isSlowOrMetered, toBackendProducts } from '@/lib/catalog';
import { FIRST_ROW, GALLERY_SIZES, GRID_CARD_SIZES, preloadImage } from '@/lib/imageSizes';
import { categoryIdsOf, findCategory, listProducts } from '@/lib/productLists';
import { LISTING_QUERY, publicKeys } from '@/lib/queryKeys';
import type { Category } from '@/types/category';
import { mapBackendProductToCard } from '@/types/product';

/**
 * When a customer points at or touches a link to a category or product, loads the first pictures
 * of that page. Which ones comes from the catalogue; without it, nothing happens.
 */
export function LinkWarmUp() {
  const client = useQueryClient();

  useEffect(() => {
    const done = new Set<string>();

    const warmUp = ({ target }: Event) => {
      const link = target instanceof Element ? target.closest<HTMLAnchorElement>('a[href]') : null;
      if (!link || link.origin !== location.origin || done.has(link.pathname)) return;
      const [, section, ...slugs] = link.pathname.split('/');
      const slug = slugs.at(-1);
      if (!slug || !['category', 'categories', 'product'].includes(section) || isSlowOrMetered()) return;
      const entries = getCatalog(client);
      if (!entries) return;
      done.add(link.pathname);

      const products = toBackendProducts(entries, []);
      if (section === 'product') {
        const product = products.find((p) => p.id === slug || p.slug === slug);
        if (product) preloadImage(mapBackendProductToCard(product).image, GALLERY_SIZES);
        return;
      }
      const category = findCategory(client.getQueryData<Category[]>(publicKeys.categoryTree) ?? [], slug);
      if (!category) return;
      listProducts(products, { ...LISTING_QUERY, categoryIds: categoryIdsOf(category) })
        .products.slice(0, FIRST_ROW)
        .forEach((product) => preloadImage(mapBackendProductToCard(product).image, GRID_CARD_SIZES));
    };

    const options = { passive: true, capture: true };
    document.addEventListener('mouseover', warmUp, options);
    document.addEventListener('touchstart', warmUp, options);
    return () => {
      document.removeEventListener('mouseover', warmUp, options);
      document.removeEventListener('touchstart', warmUp, options);
    };
  }, [client]);

  return null;
}
