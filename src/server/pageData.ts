import 'server-only';
import type { PageDataEntry } from '@/components/common/PageData';
import { GUEST_KEY } from '@/lib/customerCache';
import {
  BLOGS_QUERY,
  EXPLORER_QUERY,
  HOME_ROW_LIMIT,
  LISTING_QUERY,
  RELATED_LIMIT,
  productKeys,
  publicKeys,
} from '@/lib/queryKeys';
import {
  PRODUCT_ROWS,
  loadBlogCategories,
  loadBlogs,
  loadCategory,
  loadCategoryProducts,
  loadCategoryTree,
  loadProductRow,
  loadRelatedProducts,
} from './publicApi';

export async function homeData(): Promise<PageDataEntry[]> {
  const rows = Object.keys(PRODUCT_ROWS) as (keyof typeof PRODUCT_ROWS)[];
  return Promise.all(
    rows.map(async (row): Promise<PageDataEntry> => [
      [GUEST_KEY, ...productKeys.row(row, HOME_ROW_LIMIT)],
      await loadProductRow(row, HOME_ROW_LIMIT),
    ]),
  );
}

/** A main category. Its products are shown only if it has no subcategories. */
export async function explorerData(mainSlug?: string): Promise<PageDataEntry[]> {
  const tree = await loadCategoryTree();
  const entries: PageDataEntry[] = [[publicKeys.categoryTree, tree]];
  const main = tree.find((c) => c.slug === mainSlug);
  if (main && !main.children?.length) {
    entries.push([
      [GUEST_KEY, ...productKeys.category(main.slug, EXPLORER_QUERY)],
      await loadCategoryProducts(main.slug, EXPLORER_QUERY),
    ]);
  }
  return entries;
}

/** Empty if nothing is related yet; the browser then asks the API. */
export async function relatedData(productId: string): Promise<PageDataEntry[]> {
  const related = await loadRelatedProducts(productId, RELATED_LIMIT);
  return related.length > 0 ? [[[GUEST_KEY, ...productKeys.related(productId, RELATED_LIMIT)], related]] : [];
}

/** Null if there is no such category. */
export async function subcategoryData(categorySlug: string, subcategorySlug: string): Promise<PageDataEntry[] | null> {
  const [tree, category] = await Promise.all([loadCategoryTree(), loadCategory(subcategorySlug)]);
  // An unknown subcategory shows the products of its main category
  const shown = category ?? tree.find((c) => c.slug.toLowerCase() === categorySlug.toLowerCase());
  if (!shown) return null;

  const productsSlug = category ? subcategorySlug : shown.slug;
  return [
    [publicKeys.categoryTree, tree],
    [publicKeys.category(subcategorySlug), category],
    [
      [GUEST_KEY, ...productKeys.category(productsSlug, LISTING_QUERY)],
      await loadCategoryProducts(productsSlug, LISTING_QUERY),
    ],
  ];
}

export async function blogsData(): Promise<PageDataEntry[]> {
  const [blogs, categories] = await Promise.all([loadBlogs(BLOGS_QUERY), loadBlogCategories()]);
  return [
    [publicKeys.blogs(BLOGS_QUERY), blogs],
    [publicKeys.blogCategories, categories],
  ];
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
