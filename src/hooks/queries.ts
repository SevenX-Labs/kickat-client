"use client";

import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import { getCatalog, toBackendProducts } from '@/lib/catalog';
import { GUEST_KEY, PUBLIC_KEY, guardVipPrices, isVipKey, keepPreviousFor } from '@/lib/customerCache';
import {
  categoryIdsOf,
  findCategory,
  listProducts,
  listRelatedProducts,
  slugsToTry,
  type ProductListQuery,
} from '@/lib/productLists';
import { LISTING_QUERY, productKeys, publicKeys } from '@/lib/queryKeys';
import { bannersService, type PublicBanner } from '@/services/bannersService';
import { blogService } from '@/services/blogService';
import { categoryService } from '@/services/categoryService';
import { productService } from '@/services/productService';
import { recommendationService } from '@/services/recommendationService';
import { reviewService } from '@/services/reviewService';
import { searchService } from '@/services/searchService';
import { testimonialService } from '@/services/testimonialService';
import { userService } from '@/services/userService';
import type { BlogsQuery } from '@/types/blog';
import type { Category, CategoryProductsQuery, CategoryProductsResponse } from '@/types/category';
import { transformBackendProduct, type BackendProduct } from '@/types/product';
import type { SearchQuery, SearchResponse } from '@/types/search';

/**
 * How long data that came with a ready-made page counts as fresh. The page itself is refreshed
 * at least once an hour, so loading the data again when the page opens would bring nothing new.
 */
const PAGE_DATA_FRESH_MS = 60 * 60 * 1000;

export const RECENTLY_VIEWED = 'recently-viewed';

interface CustomerQueryOptions<T> {
  enabled?: boolean;
  staleTime?: number;
  /** See keepPreviousFor; counts the customer as the first part */
  keepPreviousParts?: number;
  /** The guest's version comes with the page */
  isPageData?: boolean;
  /** The guest's version, made from products that are already in this browser */
  preview?: (client: QueryClient) => T | null | undefined;
  /** Better than a skeleton if there is nothing else, such as the same list without filters */
  lastResort?: (client: QueryClient) => T | null | undefined;
}

/**
 * Loads data that can differ per customer. It waits while a returning customer's login
 * is being restored, so a VIP's first request already goes out as a VIP. Until it has loaded,
 * the guest's version is shown instead of a skeleton. It has no VIP prices, so the product
 * cards show a VIP a placeholder for the price.
 */
function useCustomerQuery<T>(
  key: readonly unknown[],
  load: () => Promise<T>,
  {
    enabled = true,
    staleTime,
    keepPreviousParts = 0,
    isPageData = false,
    preview,
    lastResort,
  }: CustomerQueryOptions<T> = {},
) {
  const client = useQueryClient();
  const { customerKey } = useAuth();
  const queryKey: readonly unknown[] = [customerKey ?? 'pending', ...key];

  return useQuery<T, Error, T, readonly unknown[]>({
    queryKey,
    queryFn: async () => guardVipPrices(customerKey ?? GUEST_KEY, await load()),
    enabled: enabled && customerKey !== null,
    ...(isPageData && customerKey === GUEST_KEY && { staleTime: PAGE_DATA_FRESH_MS }),
    ...(staleTime !== undefined && { staleTime }),
    // Never cached under this customer's key: it is only shown until their own data arrives
    placeholderData: <D>(previous: D | undefined, previousQuery: { queryKey: readonly unknown[] } | undefined) =>
      (isPageData ? client.getQueryData<D>([GUEST_KEY, ...key]) : undefined) ??
      (preview?.(client) as D | null | undefined) ??
      (keepPreviousParts > 0 ? keepPreviousFor(queryKey, keepPreviousParts)(previous, previousQuery) : undefined) ??
      (lastResort?.(client) as D | null | undefined) ??
      undefined,
  });
}

/** One page of a list, made from the catalogue. Undefined while there is no catalogue. */
function previewList(client: QueryClient, query: ProductListQuery) {
  const entries = getCatalog(client);
  const tree = client.getQueryData<Category[]>(publicKeys.categoryTree);
  return entries && { success: true, ...listProducts(toBackendProducts(entries, tree ?? []), query) };
}

const isNotFound = (error: unknown) => (error as { status?: number }).status === 404;

/** Tries "dogs" when "dog" does not exist, and the other way round. Null if neither does. */
async function withPluralFallback<T>(slug: string, load: (slug: string) => Promise<T>): Promise<T | null> {
  for (const candidate of slugsToTry(slug)) {
    try {
      return await load(candidate);
    } catch (error) {
      if (!isNotFound(error)) throw error;
    }
  }
  return null;
}

// ── Products ──

/** A short fixed list, such as a row on the home page */
export function useProductRow(row: 'best-sellers' | 'trending' | 'new-arrivals', limit: number, enabled = true) {
  return useCustomerQuery<BackendProduct[]>(
    productKeys.row(row, limit),
    async () => {
      const load = {
        'best-sellers': productService.getBestSellers,
        trending: productService.getTrending,
        'new-arrivals': productService.getNewArrivals,
      }[row];
      return (await load(limit))?.products ?? [];
    },
    { enabled, isPageData: true },
  );
}

/** The category as it came with the page: its first products, without any filter */
const getCategoryPage = (client: QueryClient, slug: string) =>
  client.getQueryData<CategoryProductsResponse | null>([GUEST_KEY, ...productKeys.category(slug, LISTING_QUERY)]);

function previewCategory(
  client: QueryClient,
  slug: string,
  query: CategoryProductsQuery,
): CategoryProductsResponse | undefined {
  // Filters that the browser cannot apply
  if (query.brand || query.priceMin !== undefined || query.diet || query.petSpecies) return undefined;
  const { page = 1, limit = LISTING_QUERY.limit, sort, priceMax, inStock } = query;
  const listQuery = { page, limit, sort, priceMax, inStock };

  // If the page has all products of the category, they are newer than the catalogue
  const shown = getCategoryPage(client, slug);
  if (shown && shown.meta.total <= shown.products.length) {
    return { ...shown, ...listProducts(shown.products, listQuery) };
  }
  const category = findCategory(client.getQueryData<Category[]>(publicKeys.categoryTree) ?? [], slug);
  const list = category && previewList(client, { ...listQuery, categoryIds: categoryIdsOf(category) });
  return list && { ...list, category: { id: category.id, name: category.name, slug: category.slug } };
}

/** One page of a category. Null if the category does not exist. */
export function useCategoryProducts(slug: string, query: CategoryProductsQuery, enabled = true) {
  return useCustomerQuery(
    productKeys.category(slug, query),
    () => withPluralFallback(slug, (s) => categoryService.getCategoryProducts(s, query)),
    {
      enabled,
      keepPreviousParts: 4,
      isPageData: true,
      preview: (client) => previewCategory(client, slug, query),
      lastResort: (client) => getCategoryPage(client, slug),
    },
  );
}

/** One page of the whole catalogue */
export function useProducts(query: Parameters<typeof productService.getProducts>[0], enabled = true) {
  return useCustomerQuery(
    ['products', 'all', query],
    () => productService.getProducts(query),
    {
      enabled,
      keepPreviousParts: 3,
      preview: (client) => {
        const { page = 1, limit = 10, sort, petSpecies } = query ?? {};
        return previewList(client, { page, limit, sort, petSpecies });
      },
    },
  );
}

/** The API also searches descriptions, so its own answer can have more products. */
function previewSearch(client: QueryClient, query: SearchQuery): SearchResponse | undefined {
  const { q, page = 1, limit = 12, sort = 'relevance', categoryId } = query;
  if (!q) return undefined;
  const list = previewList(client, {
    page,
    limit,
    sort,
    text: q,
    ...(categoryId && { categoryIds: new Set([categoryId]) }),
  });
  // Nothing found here does not mean that the API finds nothing
  if (!list?.products.length) return undefined;
  return { success: true, query: q, pagination: list.meta, products: list.products };
}

export function useProductSearch(query: SearchQuery) {
  return useCustomerQuery(
    ['products', 'search', query.q, query],
    () => searchService.search(query),
    {
      enabled: query.q !== '',
      keepPreviousParts: 4,
      preview: (client) => previewSearch(client, query),
    },
  );
}

function previewRelated(client: QueryClient, productId: string, limit: number): BackendProduct[] | undefined {
  const entries = getCatalog(client);
  // Without category names, as in the API's answer
  return entries && listRelatedProducts(toBackendProducts(entries, []), productId, limit);
}

export function useRelatedProducts(productId: string | undefined, limit: number) {
  return useCustomerQuery<BackendProduct[]>(
    productKeys.related(productId, limit),
    async () => {
      const res = await productService.getRelatedProducts(productId!, limit);
      if (!res?.success) throw new Error('Could not load related products');
      return res.relatedProducts ?? [];
    },
    {
      enabled: Boolean(productId),
      isPageData: true,
      // The page shows them at once, but its copy can be a day old
      staleTime: 0,
      preview: (client) => {
        const list = productId && previewRelated(client, productId, limit);
        return list || undefined;
      },
    },
  );
}

export type ProductDetails = ReturnType<typeof transformBackendProduct>;

/** Finds a product in any list this customer has already loaded. */
function findListedProduct(client: QueryClient, customerKey: string | null, idOrSlug: string): ProductDetails | undefined {
  if (customerKey === null) return undefined;
  for (const [, data] of client.getQueriesData<unknown>({ queryKey: [customerKey, 'products'] })) {
    const list = Array.isArray(data) ? data : (data as { products?: unknown } | null | undefined)?.products;
    if (!Array.isArray(list)) continue;
    const match = (list as BackendProduct[]).find((p) => p.id === idOrSlug || p.slug === idOrSlug);
    if (match) return transformBackendProduct(match);
  }
  return undefined;
}

/**
 * Full details of a product. The page comes with the guest's version, which is
 * also right for normal customers; a VIP's own copy is loaded to get the VIP prices.
 */
export function useProduct(guestProduct: ProductDetails): ProductDetails {
  const client = useQueryClient();
  const { customerKey } = useAuth();
  const isVip = isVipKey(customerKey);
  const id = guestProduct.id;

  const { data, isError } = useQuery<ProductDetails>({
    queryKey: [customerKey ?? 'pending', 'product', id],
    queryFn: async () => {
      const res = await productService.getProductById(id);
      return transformBackendProduct(guardVipPrices(customerKey ?? GUEST_KEY, res.product));
    },
    enabled: customerKey !== null,
    ...(customerKey === GUEST_KEY && { staleTime: PAGE_DATA_FRESH_MS }),
    ...(isVip
      ? { placeholderData: () => findListedProduct(client, customerKey, id) ?? guestProduct }
      : { initialData: guestProduct }),
  });

  // If a VIP's own copy cannot be loaded, the normal price is better than none
  return data ?? (isError ? guardVipPrices(customerKey ?? GUEST_KEY, guestProduct) : guestProduct);
}

// ── For the logged-in customer ──

export function useRecommendedProducts(limit: number) {
  const { customerKey } = useAuth();
  return useCustomerQuery(
    ['products', 'recommended', limit],
    async () => {
      const res = await recommendationService.getRecommended(limit);
      // The service reports failures this way; do not remember them as an empty list
      if (!res?.success) throw new Error('Could not load recommendations');
      return res;
    },
    { enabled: customerKey !== GUEST_KEY },
  );
}

/** Newest first. `products` for customers with server history, otherwise `local` from this browser. */
export function useRecentlyViewed(limit: number) {
  const { customerKey } = useAuth();
  return useCustomerQuery([RECENTLY_VIEWED, limit], async () => {
    if (customerKey !== GUEST_KEY) {
      const res = await recommendationService.getRecentlyViewed(limit);
      if (res?.success && res.products?.length > 0) return { products: res.products };
      // The list saved in this browser has normal prices only
      if (isVipKey(customerKey)) return { products: [] };
    }
    return { local: await userService.getRecentlyViewed() };
  });
}

export function useRecentSearches() {
  const { customerKey } = useAuth();
  // Every search changes this list, so always ask again
  return useCustomerQuery(
    ['recent-searches'],
    async () => (await searchService.getRecentSearches()).recentSearches ?? [],
    { enabled: customerKey !== GUEST_KEY, staleTime: 0 },
  );
}

export function useProductReviews(productId: string) {
  return useCustomerQuery(['reviews', productId], async () => {
    const [summary, reviews] = await Promise.allSettled([
      reviewService.getReviewSummary(productId),
      reviewService.getReviews({ productId, limit: 50, sort: 'newest' }),
    ]);
    if (summary.status === 'rejected' && reviews.status === 'rejected') throw summary.reason;
    return {
      summary: (summary.status === 'fulfilled' && summary.value?.summary) || null,
      reviews: (reviews.status === 'fulfilled' && reviews.value?.reviews) || [],
    };
  });
}

// ── The same for everyone ──

export function useHomeBanners() {
  return useQuery<PublicBanner[]>({
    queryKey: publicKeys.homeBanners,
    staleTime: PAGE_DATA_FRESH_MS,
    queryFn: async () => {
      const res = await bannersService.getPublicBanners();
      return Array.isArray(res?.banners) ? res.banners : [];
    },
  });
}

export function useCategories() {
  return useQuery<Category[]>({
    queryKey: publicKeys.categoryTree,
    staleTime: PAGE_DATA_FRESH_MS,
    queryFn: async () => (await categoryService.getCategoryTree()).categories ?? [],
  });
}

/** Null if there is no such category. */
export function useCategory(slug: string) {
  return useQuery<Category | null>({
    queryKey: publicKeys.category(slug),
    staleTime: PAGE_DATA_FRESH_MS,
    queryFn: async () => (await withPluralFallback(slug, categoryService.getCategoryById))?.category ?? null,
  });
}

export function useBlogs(query: BlogsQuery) {
  return useQuery({
    queryKey: publicKeys.blogs(query),
    staleTime: PAGE_DATA_FRESH_MS,
    queryFn: () => blogService.getBlogs(query),
    placeholderData: (previous) => previous,
  });
}

export function useBlogCategories() {
  return useQuery<string[]>({
    queryKey: publicKeys.blogCategories,
    staleTime: PAGE_DATA_FRESH_MS,
    queryFn: async () => (await blogService.getBlogCategories()).categories ?? [],
  });
}

export function useTestimonials(limit: number) {
  return useQuery({
    queryKey: [PUBLIC_KEY, 'testimonials', limit],
    queryFn: async () => (await testimonialService.getTestimonials(limit)).data ?? [],
  });
}

export function useTrendingSearches() {
  return useQuery<string[]>({
    queryKey: [PUBLIC_KEY, 'trending-searches'],
    queryFn: async () => (await searchService.getTrendingSearches()).trendingSearches ?? [],
  });
}
