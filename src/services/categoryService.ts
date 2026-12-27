import { enrichProductsWithVariants } from './productService';
import { api } from './api';
import {
  CategoriesResponse,
  CategoryProductsQuery,
  CategoryProductsResponse,
  CategorySummary,
  SingleCategoryResponse,
} from '@/types/category';

/** Largest `limit` the category products endpoint accepts. */
const MAX_PAGE_SIZE = 50;

export const categoryService = {
  /**
   * GET /api/v1/categories
   * Fetch flat list of active categories ordered by display order
   */
  async getCategories(): Promise<CategoriesResponse> {
    return api<CategoriesResponse>('/categories', { method: 'GET' });
  },

  /**
   * GET /api/v1/categories/tree
   * Fetch active root categories with active child categories
   */
  async getCategoryTree(): Promise<CategoriesResponse> {
    return api<CategoriesResponse>('/categories/tree', { method: 'GET' });
  },

  /**
   * GET /api/v1/categories/:id
   * Fetch category details using either UUID or slug
   */
  async getCategoryById(idOrSlug: string): Promise<SingleCategoryResponse> {
    return api<SingleCategoryResponse>(`/categories/${encodeURIComponent(idOrSlug)}`, { method: 'GET' });
  },

  /**
   * GET /api/v1/categories/:id/products
   * Fetch paginated products belonging to a category, including nested subcategories
   */
  async getCategoryProducts(
    idOrSlug: string,
    query: CategoryProductsQuery = {}
  ): Promise<CategoryProductsResponse> {
    const params = new URLSearchParams();

    if (query.page) params.set('page', String(query.page));
    if (query.limit) params.set('limit', String(query.limit));
    if (query.sort) params.set('sort', query.sort);
    if (query.priceMin !== undefined) params.set('priceMin', String(query.priceMin));
    if (query.priceMax !== undefined) params.set('priceMax', String(query.priceMax));
    if (query.inStock !== undefined) params.set('inStock', String(query.inStock));
    if (query.brand) params.set('brand', query.brand);
    if (query.petSpecies) params.set('petSpecies', query.petSpecies);
    if (query.diet) params.set('diet', query.diet);

    const qs = params.toString();
    const endpoint = `/categories/${encodeURIComponent(idOrSlug)}/products${qs ? `?${qs}` : ''}`;
    const res = await api<CategoryProductsResponse>(endpoint, { method: 'GET' });
    if (res && Array.isArray(res.products)) {
      await enrichProductsWithVariants(res.products);
    }
    return res;
  },

  /**
   * Product count and a sample photo for each subcategory, keyed by slug.
   * The API has no counts endpoint, so this groups the parent's product pages,
   * and skips variant enrichment because only the category and image are needed.
   */
  async getSubcategorySummaries(parentSlug: string): Promise<Record<string, CategorySummary>> {
    const fetchPage = (page: number) =>
      api<CategoryProductsResponse>(
        `/categories/${encodeURIComponent(parentSlug)}/products?limit=${MAX_PAGE_SIZE}&page=${page}`,
        { method: 'GET' }
      );

    const first = await fetchPage(1);
    const rest = await Promise.all(
      Array.from({ length: Math.max(0, first.meta.totalPages - 1) }, (_, i) => fetchPage(i + 2))
    );

    const summaries: Record<string, CategorySummary> = {};
    for (const product of [first, ...rest].flatMap((res) => res.products)) {
      const slug = product.category?.slug;
      if (!slug) continue;
      const summary = (summaries[slug] ??= { count: 0, imageUrl: null });
      summary.count += 1;
      summary.imageUrl ??= product.images?.[0] || null;
    }
    return summaries;
  },
};
