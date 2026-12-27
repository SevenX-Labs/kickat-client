import type { Category } from '@/types/category';
import type { BackendProduct } from '@/types/product';

/**
 * Filters and sorts products exactly like the API does, so a list can be shown at once from
 * products that are already here. Keep this in step with categories.service.ts,
 * products.service.ts and search.service.ts on the server.
 */
export interface ProductListQuery {
  categoryIds?: ReadonlySet<string>;
  petSpecies?: string;
  priceMax?: number;
  inStock?: boolean;
  /** Matches the name or the brand; the API also looks in descriptions */
  text?: string;
  sort?: string;
  page: number;
  limit: number;
}

type Compare = (a: BackendProduct, b: BackendProduct) => number;

const newestFirst: Compare = (a, b) =>
  (b.createdAt ?? '').localeCompare(a.createdAt ?? '') || (a.id < b.id ? -1 : 1);

const COMPARE: Record<string, Compare> = {
  popularity: (a, b) => (b.reviewsCount ?? 0) - (a.reviewsCount ?? 0),
  price_asc: (a, b) => a.price - b.price,
  price_desc: (a, b) => b.price - a.price,
  rating: (a, b) => (b.rating ?? 0) - (a.rating ?? 0),
  relevance: (a, b) => (b.rating ?? 0) - (a.rating ?? 0),
};

export function listProducts(all: readonly BackendProduct[], query: ProductListQuery) {
  const { categoryIds, petSpecies, priceMax, inStock, page, limit } = query;
  const text = query.text?.trim().toLowerCase();
  const compare = COMPARE[query.sort ?? ''];

  const matches = all
    .filter(
      (p) =>
        (!categoryIds || categoryIds.has(p.categoryId)) &&
        (!petSpecies || p.petSpecies === petSpecies.toUpperCase()) &&
        // Like the API: the normal price and the product's own stock, not those of a variant
        (priceMax === undefined || p.price <= priceMax) &&
        (!inStock || p.stock > 0) &&
        (!text || p.name.toLowerCase().includes(text) || p.brand?.toLowerCase().includes(text)),
    )
    .sort((a, b) => compare?.(a, b) || newestFirst(a, b));

  return {
    products: matches.slice((page - 1) * limit, page * limit),
    meta: { total: matches.length, page, limit, totalPages: Math.ceil(matches.length / limit) },
  };
}

/** Products of the same category or for the same pet */
export function listRelatedProducts(all: readonly BackendProduct[], id: string, limit: number): BackendProduct[] {
  const product = all.find((p) => p.id === id || p.slug === id);
  if (!product) return [];
  return all
    .filter(
      (p) =>
        p.id !== product.id &&
        (p.categoryId === product.categoryId || (product.petSpecies && p.petSpecies === product.petSpecies)),
    )
    .sort((a, b) => COMPARE.rating(a, b) || newestFirst(a, b))
    .slice(0, limit);
}

/** "dogs" also finds "dog", and the other way round. */
export const slugsToTry = (slug: string) => [slug, slug.endsWith('s') ? slug.slice(0, -1) : `${slug}s`];

export function findCategory(tree: readonly Category[], slug: string): Category | undefined {
  const all = tree.flatMap((main) => [main, ...(main.children ?? [])]);
  for (const candidate of slugsToTry(slug)) {
    const match = all.find((c) => c.slug === candidate || c.id === candidate);
    if (match) return match;
  }
  return undefined;
}

export const categoryIdsOf = (category: Category): Set<string> =>
  new Set([category.id, ...(category.children ?? []).map(({ id }) => id)]);
