import 'server-only';
import { QueryClient, dehydrate, type DehydratedState } from '@tanstack/react-query';
import { GUEST_KEY } from '@/lib/customerCache';
import { BLOGS_QUERY, EXPLORER_QUERY, HOME_ROW_LIMIT, LISTING_QUERY, productKeys, publicKeys } from '@/lib/queryKeys';
import {
  PRODUCT_ROWS,
  loadBlogCategories,
  loadBlogs,
  loadCategory,
  loadCategoryProducts,
  loadCategoryTree,
  loadProductRow,
} from './publicApi';

/** The data of a ready-made page, for HydrationBoundary: the browser then does not load it again. */
function toState(entries: [key: readonly unknown[], data: unknown][]): DehydratedState {
  const client = new QueryClient();
  for (const [key, data] of entries) client.setQueryData(key, data);
  return dehydrate(client);
}

export async function homeData(): Promise<DehydratedState> {
  const rows = Object.keys(PRODUCT_ROWS) as (keyof typeof PRODUCT_ROWS)[];
  return toState(
    await Promise.all(
      rows.map(async (row): Promise<[readonly unknown[], unknown]> => [
        [GUEST_KEY, ...productKeys.row(row, HOME_ROW_LIMIT)],
        await loadProductRow(row, HOME_ROW_LIMIT),
      ]),
    ),
  );
}

/** A main category. Its products are shown only if it has no subcategories. */
export async function explorerData(mainSlug?: string): Promise<DehydratedState> {
  const tree = await loadCategoryTree();
  const entries: Parameters<typeof toState>[0] = [[publicKeys.categoryTree, tree]];
  const main = tree.find((c) => c.slug === mainSlug);
  if (main && !main.children?.length) {
    entries.push([
      [GUEST_KEY, ...productKeys.category(main.slug, EXPLORER_QUERY)],
      await loadCategoryProducts(main.slug, EXPLORER_QUERY),
    ]);
  }
  return toState(entries);
}

/** Null if there is no such category. */
export async function subcategoryData(categorySlug: string, subcategorySlug: string): Promise<DehydratedState | null> {
  const [tree, category] = await Promise.all([loadCategoryTree(), loadCategory(subcategorySlug)]);
  // An unknown subcategory shows the products of its main category
  const shown = category ?? tree.find((c) => c.slug.toLowerCase() === categorySlug.toLowerCase());
  if (!shown) return null;

  const productsSlug = category ? subcategorySlug : shown.slug;
  return toState([
    [publicKeys.categoryTree, tree],
    [publicKeys.category(subcategorySlug), category],
    [
      [GUEST_KEY, ...productKeys.category(productsSlug, LISTING_QUERY)],
      await loadCategoryProducts(productsSlug, LISTING_QUERY),
    ],
  ]);
}

export async function blogsData(): Promise<DehydratedState> {
  const [blogs, categories] = await Promise.all([loadBlogs(BLOGS_QUERY), loadBlogCategories()]);
  return toState([
    [publicKeys.blogs(BLOGS_QUERY), blogs],
    [publicKeys.blogCategories, categories],
  ]);
}

/** Addresses of all main categories and subcategories */
export async function mainCategoryParams() {
  return (await loadCategoryTree()).map(({ slug }) => ({ categorySlug: slug }));
}
export async function subcategoryParams() {
  return (await loadCategoryTree()).flatMap(({ slug, children = [] }) =>
    children.map((child) => ({ categorySlug: slug, subcategorySlug: child.slug })),
  );
}
