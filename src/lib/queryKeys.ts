import type { BlogsQuery } from '@/types/blog';
import type { CategoryProductsQuery } from '@/types/category';
import { PUBLIC_KEY } from './customerCache';

/**
 * Keys of the data that comes with the ready-made pages. The server and the browser must
 * use exactly the same ones, or the browser would load everything again.
 */

/** The first part, the customer, is added by useCustomerQuery */
export const productKeys = {
  row: (row: string, limit: number) => ['products', row, limit] as const,
  category: (slug: string, query: CategoryProductsQuery) => ['products', 'category', slug, query] as const,
  related: (productId: string | undefined, limit: number) => ['products', 'related', productId, limit] as const,
};

export const publicKeys = {
  /** All products, see lib/catalog.ts */
  catalog: [PUBLIC_KEY, 'catalog'] as const,
  categoryTree: [PUBLIC_KEY, 'category-tree'] as const,
  category: (slug: string) => [PUBLIC_KEY, 'category', slug] as const,
  homeBanners: [PUBLIC_KEY, 'home-banners'] as const,
  blogs: (query: BlogsQuery) => [PUBLIC_KEY, 'blogs', query] as const,
  blogCategories: [PUBLIC_KEY, 'blog-categories'] as const,
};

/** What each list shows before the customer changes a filter, the sort or the page */
export const HOME_ROW_LIMIT = 4;
export const RELATED_LIMIT = 6;
export const LISTING_QUERY = { page: 1, limit: 12, sort: 'popularity' };
export const EXPLORER_QUERY = { page: 1, limit: 8, sort: 'popularity' };
export const BLOGS_QUERY = { page: 1, limit: 9 };

/** Every query with prices or stock of products */
export const isProductQuery = ({ queryKey }: { queryKey: readonly unknown[] }) =>
  queryKey[1] === 'products' || queryKey[1] === 'product';
