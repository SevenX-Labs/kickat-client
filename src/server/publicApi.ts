import 'server-only';
import { unstable_cache } from 'next/cache';
import { cache } from 'react';
import { CONFIG } from '@/constants/config';
import { toBackendProducts, type CatalogEntry } from '@/lib/catalog';
import { GUEST_KEY, guardVipPrices } from '@/lib/customerCache';
import { findCategory, listRelatedProducts, slugsToTry } from '@/lib/productLists';
import type { BlogPost, BlogsResponse } from '@/types/blog';
import type { Category, CategoryProductsResponse } from '@/types/category';
import type { BackendProduct, BackendProductVariant } from '@/types/product';
import type { HomeBannersResponse, PublicBanner } from '@/services/bannersService';

/**
 * Loads data for the ready-made pages, always as a guest: no cookies and no login.
 *
 * A failed request throws. Next.js then keeps the last good copy of the page and tries again
 * at a later visit, so an error or an empty list is never saved. Only a 404 is an answer.
 */

/** Admin saves refresh a page at once (see api/revalidate); this is the safety net. */
const REFRESH_SECONDS = 60 * 60;
/** Related products are only a first view that the browser replaces, so their copy may be older */
const RELATED_REFRESH_SECONDS = 24 * 60 * 60;
const TIMEOUT_MS = 15_000;

const isBuilding = process.env.NEXT_PHASE === 'phase-production-build';
const MAX_ATTEMPTS = isBuilding ? 6 : 2;
const MAX_WAIT_MS = isBuilding ? 65_000 : 1_000;
/**
 * Next.js keeps answers from earlier builds and would use them again. With this in the request
 * or key, every build starts with fresh data.
 */
const BUILD_ID = isBuilding ? String(Date.now()) : undefined;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function request(path: string, tags: string[], refreshSeconds: number): Promise<Response> {
  const secret = process.env.REVALIDATE_SECRET;
  return fetch(CONFIG.API_BASE_URL + path, {
    headers: {
      ...(secret && { 'x-site-secret': secret }),
      ...(BUILD_ID && { 'x-build-id': BUILD_ID }),
    },
    next: { revalidate: refreshSeconds, tags },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

/** Null if the API says that it does not exist. */
async function load<T>(path: string, tags: string[], refreshSeconds = REFRESH_SECONDS): Promise<T | null> {
  for (let attempt = 1; ; attempt++) {
    let failure: unknown;
    let waitMs = attempt * 1_000;
    let canRetry = true;
    try {
      const res = await request(path, tags, refreshSeconds);
      if (res.ok) return guardVipPrices(GUEST_KEY, (await res.json()) as T);
      if (res.status === 404) return null;
      failure = new Error(`GET ${path} answered ${res.status}`);
      // Any other 4xx is a mistake in the request
      canRetry = res.status >= 500 || res.status === 429;
      waitMs = Math.max(waitMs, Number(res.headers.get('retry-after')) * 1_000 || 0);
    } catch (error) {
      failure = error;
    }
    if (!canRetry || attempt >= MAX_ATTEMPTS) throw failure;
    await wait(Math.min(waitMs, MAX_WAIT_MS));
  }
}

/** For lists that always exist */
async function loadExisting<T>(path: string, tags: string[]): Promise<T> {
  const data = await load<T>(path, tags);
  if (data === null) throw new Error(`GET ${path} answered 404`);
  return data;
}

function pick<T extends object, K extends keyof T>(item: T, keys: readonly K[]): Pick<T, K> {
  return Object.fromEntries(keys.filter((key) => item[key] != null).map((key) => [key, item[key]])) as Pick<T, K>;
}

const CARD_FIELDS = [
  'id', 'name', 'slug', 'type', 'price', 'discountPrice', 'stock', 'rating', 'reviewsCount',
  'brand', 'petSpecies', 'categoryId', 'isBestSeller', 'isTrending', 'imageUrl', 'createdAt', 'variantCount',
] as const satisfies readonly (keyof BackendProduct)[];
const CARD_VARIANT_FIELDS = [
  'id', 'productId', 'name', 'price', 'discountPrice', 'stock', 'isDefault', 'imageUrl', 'attributes',
] as const satisfies readonly (keyof BackendProductVariant)[];

/** Leaves out descriptions and everything else a card does not show, to keep pages small. */
function toCardProduct(product: BackendProduct): BackendProduct {
  return {
    ...pick(product, CARD_FIELDS),
    ...(!product.imageUrl && { images: product.images?.slice(0, 1) }),
    ...(product.category && { category: pick(product.category, ['id', 'name', 'slug']) }),
    ...(product.variants?.length && {
      variants: product.variants.map((v) => ({
        ...pick(v, CARD_VARIANT_FIELDS),
        ...(!v.imageUrl && { images: v.images?.slice(0, 1) }),
      })),
    }),
  } as BackendProduct;
}

function toMenuCategory(category: Category): Category {
  return {
    ...pick(category, ['id', 'name', 'slug', 'imageUrl', 'parentId', 'isActive', 'order']),
    ...(category.children && { children: category.children.map(toMenuCategory) }),
  } as Category;
}

export const loadCategoryTree = cache(async (): Promise<Category[]> => {
  const res = await loadExisting<{ categories: Category[] }>('/categories/tree', ['categories']);
  return res.categories.map(toMenuCategory);
});

export const loadCategory = cache(async (slug: string): Promise<Category | null> => {
  const listed = findCategory(await loadCategoryTree(), slug);
  if (listed) return { ...listed, children: listed.children ?? [] };
  for (const candidate of slugsToTry(slug)) {
    const res = await load<{ category: Category }>(`/categories/${encodeURIComponent(candidate)}`, ['categories']);
    if (res) return toMenuCategory(res.category);
  }
  return null;
});

export async function loadCategoryProducts(
  slug: string,
  { page, limit, sort }: { page: number; limit: number; sort: string },
): Promise<CategoryProductsResponse | null> {
  const query = new URLSearchParams({ page: String(page), limit: String(limit), sort });
  for (const candidate of slugsToTry(slug)) {
    const res = await load<CategoryProductsResponse>(
      `/categories/${encodeURIComponent(candidate)}/products?${query}`,
      ['categories', `category:${candidate}`],
    );
    if (res) return { ...res, products: res.products.map(toCardProduct) };
  }
  return null;
}

export const PRODUCT_ROWS = {
  'best-sellers': '/products/best-sellers?',
  trending: '/products/trending?',
  'new-arrivals': '/products?sort=newest&',
} as const;

export async function loadProductRow(row: keyof typeof PRODUCT_ROWS, limit: number): Promise<BackendProduct[]> {
  const res = await loadExisting<{ products: BackendProduct[] }>(`${PRODUCT_ROWS[row]}limit=${limit}`, ['home']);
  return res.products.map(toCardProduct);
}

/** Public, non-personal homepage banners rendered directly into the initial HTML. */
export async function loadHomeBanners(): Promise<PublicBanner[]> {
  const res = await load<HomeBannersResponse>('/home/banners', ['home']);
  return Array.isArray(res?.banners) ? res.banners : [];
}

const PRODUCTS_PER_REQUEST = 50;

/** All products with everything their pages need. Empty if the API is older than this website. */
async function loadAllProducts(): Promise<Map<string, BackendProduct>> {
  const products = new Map<string, BackendProduct>();
  for (let page = 1, pages = 1; page <= pages; page++) {
    const res = await load<{ meta: { totalPages: number }; products: BackendProduct[] }>(
      `/products/catalog/details?page=${page}&limit=${PRODUCTS_PER_REQUEST}`,
      [],
    );
    if (!res) break;
    pages = res.meta.totalPages;
    for (const product of res.products) products.set(product.id, product);
  }
  return products;
}

let allProducts: Promise<Map<string, BackendProduct>> | undefined;

/**
 * While the website is built, a few big requests replace one for each product. The page still
 * gets its own tag, so a later save of the product refreshes it.
 */
async function loadProductForBuild(id: string): Promise<BackendProduct | undefined> {
  allProducts ??= loadAllProducts();
  const product = (await allProducts).get(id);
  if (!product) return undefined;
  const remember = unstable_cache(async () => product, ['product', id, BUILD_ID ?? ''], {
    tags: [`product:${id}`],
    revalidate: REFRESH_SECONDS,
  });
  return remember();
}

export const loadProduct = cache(async (idOrSlug: string): Promise<BackendProduct | null> => {
  const ready = isBuilding ? await loadProductForBuild(idOrSlug) : undefined;
  if (ready) return ready;
  const res = await load<{ product: BackendProduct }>(`/products/${encodeURIComponent(idOrSlug)}`, [
    `product:${idOrSlug}`,
  ]);
  return res?.product ?? null;
});

/**
 * Shown at once below a product, until the browser has the current list. The exact stock is
 * left out: with it, every order would change many pages and use up the free page saves.
 */
export async function loadRelatedProducts(id: string, limit: number): Promise<BackendProduct[]> {
  // Its own address: Next.js keeps one copy for each address, and the other one is refreshed hourly
  const catalog = await load<{ products?: CatalogEntry[] }>('/products/catalog?for=related', [], RELATED_REFRESH_SECONDS);
  return listRelatedProducts(toBackendProducts(catalog?.products ?? [], []), id, limit)
    .map(toCardProduct)
    .map((product) => ({
      ...product,
      stock: Math.min(product.stock, 1),
      variants: product.variants?.map((v) => ({ ...v, stock: Math.min(v.stock, 1) })),
    }));
}

/** Empty if the API is older than this website and does not have the catalogue yet. */
export async function loadProductIds(): Promise<string[]> {
  const res = await load<{ products?: { id: string }[] }>('/products/catalog', ['catalog']);
  return res?.products?.map(({ id }) => id) ?? [];
}

export async function loadBlogs(query: { page: number; limit: number }): Promise<BlogsResponse> {
  return loadExisting<BlogsResponse>(`/blogs?page=${query.page}&limit=${query.limit}`, ['blogs']);
}

export async function loadBlogCategories(): Promise<string[]> {
  return (await loadExisting<{ categories?: string[] }>('/blogs/categories', ['blogs'])).categories ?? [];
}

export const loadBlog = cache(async (slug: string): Promise<BlogPost | null> => {
  const res = await load<{ blog: BlogPost }>(`/blogs/${encodeURIComponent(slug)}`, [`blog:${slug}`]);
  return res?.blog ?? null;
});
