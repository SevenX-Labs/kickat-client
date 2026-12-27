"use client";

import { Suspense, useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import ProductCard from '../common/ProductCard/ProductCard';
import {
  Search,
  SlidersHorizontal,
  X,
  RotateCcw,
  ChevronRight,
  ChevronLeft,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Filter,
} from 'lucide-react';
import { useCategories, useCategory, useCategoryProducts } from '@/hooks/queries';
import { NO_PARAMS, toPageNumber, useDelayedInput, useUrlFilters } from '@/hooks/useUrlFilters';
import { usePrefetchWhenVisible } from '@/hooks/usePrefetchWhenVisible';
import { LISTING_QUERY } from '@/lib/queryKeys';
import { Category } from '@/types/category';
import { mapBackendProductListToCards } from '@/types/product';
import { Skeleton } from '@/components/ui/Skeleton';
import { CategoryNotFound } from './CategoryNotFound';
import styles from './CategoryListing.module.css';

interface CategoryListingProps {
  categorySlug: string;
  subcategorySlug?: string;
}

const NO_CATEGORIES: Category[] = [];

/** The sort names used in the URL and the drop-downs, as the API calls them */
const API_SORT: Record<string, string> = {
  'price-low': 'price_asc',
  'price-high': 'price_desc',
  rating: 'rating',
  newest: 'newest',
};

const MAX_PRICE = 6000;
const TOP_RATING = 4.5;
const FILTER_DEFAULTS = {
  sort: 'featured',
  maxPrice: String(MAX_PRICE),
  inStock: '',
  minRating: '0',
  q: '',
  page: '1',
};

/** Reads the filters from the URL. The fallback puts the products in the static HTML. */
export function CategoryListing(props: CategoryListingProps) {
  return (
    <Suspense fallback={<Listing {...props} params={NO_PARAMS} />}>
      <ListingWithFilters {...props} />
    </Suspense>
  );
}

function ListingWithFilters(props: CategoryListingProps) {
  return <Listing {...props} params={useSearchParams()} />;
}

interface SubcategoryCheckboxProps {
  name: string;
  href: string;
  checked: boolean;
}

function SubcategoryCheckbox({ name, href, checked }: SubcategoryCheckboxProps) {
  const router = useRouter();
  const prefetchProps = usePrefetchWhenVisible<HTMLLabelElement>(href);

  return (
    <label className={styles.checkLabel} {...prefetchProps}>
      <input
        type="checkbox"
        checked={checked}
        onChange={() => router.push(href)}
        className={styles.checkbox}
      />
      <span className={styles.checkText}>{name}</span>
    </label>
  );
}

function Listing({ categorySlug, subcategorySlug, params }: CategoryListingProps & { params: typeof NO_PARAMS }) {
  const basePath = usePathname().startsWith('/categories') ? '/categories' : '/category';
  const { filters, setFilters } = useUrlFilters(FILTER_DEFAULTS, params);

  const sortBy = filters.sort;
  const inStockOnly = filters.inStock === '1';
  const currentPage = toPageNumber(filters.page);
  const appliedMaxPrice = Number(filters.maxPrice) || MAX_PRICE;

  const search = useDelayedInput(filters.q, (q) => setFilters({ q }));
  const priceSlider = useDelayedInput(String(appliedMaxPrice), (maxPrice) => setFilters({ maxPrice, page: '1' }));
  const searchQuery = search.draft;
  const maxPrice = Number(priceSlider.draft);

  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  // Active identifier for API query
  const targetSlug = (subcategorySlug || categorySlug || '').trim();

  // Lock background scroll when mobile filter drawer is open
  useEffect(() => {
    if (mobileFilterOpen) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [mobileFilterOpen]);

  // 1. Category information & tree
  const treeQuery = useCategories();
  const categoryQuery = useCategory(targetSlug);
  const categoryTree = treeQuery.data ?? NO_CATEGORIES;

  const isTarget = (c: Category) =>
    c.slug.toLowerCase() === categorySlug.toLowerCase() ||
    c.slug.toLowerCase() === targetSlug.toLowerCase() ||
    c.id === targetSlug;
  // If the category itself was not found, the tree may still know it
  const category: Category | null =
    categoryQuery.data ??
    categoryTree.find(isTarget) ??
    categoryTree.flatMap((c) => c.children ?? []).find((c) => c.slug.toLowerCase() === targetSlug.toLowerCase() || c.id === targetSlug) ??
    null;
  const parentCategory = category
    ? categoryTree.find((c) => c.id === category.parentId || c.children?.some((child) => child.id === category.id)) ?? null
    : null;
  const notFound = categoryQuery.isSuccess && !treeQuery.isPending && !category;

  // 2. Category products. An unknown subcategory shows the products of its main category
  const productsSlug = categoryQuery.data === null && category ? category.slug : targetSlug;
  const productsQuery = useCategoryProducts(productsSlug, {
    ...LISTING_QUERY,
    page: currentPage,
    ...(API_SORT[sortBy] && { sort: API_SORT[sortBy] }),
    ...(appliedMaxPrice < MAX_PRICE && { priceMax: appliedMaxPrice }),
    ...(inStockOnly && { inStock: true }),
  });
  const loading = productsQuery.isPending;
  const error = productsQuery.isError ? 'Unable to load products for this category.' : null;
  const totalProducts = productsQuery.data?.meta?.total ?? 0;
  const totalPages = productsQuery.data?.meta?.totalPages ?? 1;

  // Search and rating narrow down the products of the current page
  const q = searchQuery.trim().toLowerCase();
  const listedProducts = mapBackendProductListToCards(productsQuery.data?.products ?? []);
  // Without any review the rating filter could only show an empty page, so it is hidden and ignored
  const hasRatings = listedProducts.some((p) => (p.rating || 0) > 0);
  const minRating = hasRatings ? Number(filters.minRating) || 0 : 0;
  const products = listedProducts.filter(
    (p) =>
      (!q || p.name.toLowerCase().includes(q) || p.brand?.toLowerCase().includes(q)) &&
      (p.rating || 0) >= minRating,
  );

  // Handlers
  const goToPage = (page: number) => {
    setFilters({ page: String(page) }, { push: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const clearAllFilters = () => {
    search.reset(FILTER_DEFAULTS.q);
    priceSlider.reset(FILTER_DEFAULTS.maxPrice);
    setFilters(FILTER_DEFAULTS);
  };

  const mainCategoryPath = `${basePath}/${parentCategory?.slug || category?.slug || categorySlug}`;

  const activeFilterCount =
    (searchQuery ? 1 : 0) +
    (maxPrice < MAX_PRICE ? 1 : 0) +
    (inStockOnly ? 1 : 0) +
    (minRating > 0 ? 1 : 0) +
    (sortBy !== 'featured' ? 1 : 0);

  // Available Subcategories List from Tree or Category
  const availableSubcategories = useMemo(() => {
    if (category?.children && category.children.length > 0) {
      return category.children;
    }
    if (parentCategory?.children && parentCategory.children.length > 0) {
      return parentCategory.children;
    }
    // Fallback lookup in categoryTree
    const matchedRoot = categoryTree.find(
      (c) => c.id === category?.id || c.slug === categorySlug || c.slug === category?.slug
    );
    return matchedRoot?.children || [];
  }, [category, parentCategory, categoryTree, categorySlug]);

  // Display Name & Breadcrumb
  const categoryDisplayName = category?.name || (categorySlug.charAt(0).toUpperCase() + categorySlug.slice(1));

  // 404 Not Found State
  if (notFound) return <CategoryNotFound />;

  return (
    <div className={styles.pageWrapper}>
      {/* Mobile Filter Overlay */}
      {mobileFilterOpen && (
        <div
          className={styles.mobileFilterOverlay}
          onClick={() => setMobileFilterOpen(false)}
        />
      )}

      <div className={styles.topContainer}>
        {/* Breadcrumbs */}
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          <Link href="/" className={styles.breadcrumbLink}>Home</Link>
          <span className={styles.breadcrumbSep}>/</span>
          <Link href="/categories" className={styles.breadcrumbLink}>Categories</Link>
          <span className={styles.breadcrumbSep}>/</span>
          {parentCategory ? (
            <>
              <Link href={`/categories/${parentCategory.slug}`} className={styles.breadcrumbLink}>
                {parentCategory.name}
              </Link>
              <span className={styles.breadcrumbSep}>/</span>
              <span className={styles.breadcrumbCurrent}>{categoryDisplayName}</span>
            </>
          ) : (
            <span className={styles.breadcrumbCurrent}>{categoryDisplayName}</span>
          )}
        </nav>
      </div>

      {/* Main Layout: Sidebar Filters + Main Content */}
      <div className={styles.mainLayout}>
        {/* Sidebar Filters Column (Sticky) */}
        <aside className={`${styles.sidebar} ${mobileFilterOpen ? styles.sidebarMobileOpen : ''}`}>
          <div className={styles.sidebarHeader}>
            <div className={styles.sidebarTitleRow}>
              <SlidersHorizontal className={styles.filterIcon} size={18} />
              <h2 className={styles.sidebarTitle}>Filters</h2>
              {activeFilterCount > 0 && (
                <span className={styles.activePill}>{activeFilterCount}</span>
              )}
            </div>
            <div className={styles.sidebarActions}>
              {activeFilterCount > 0 && (
                <button onClick={clearAllFilters} className={styles.clearBtn}>
                  Clear all
                </button>
              )}
              <button
                onClick={() => setMobileFilterOpen(false)}
                className={styles.closeMobileBtn}
                aria-label="Close filters"
              >
                <X size={22} />
              </button>
            </div>
          </div>

          <div className={styles.sidebarBody}>
            {/* Sort By Filter Group */}
            <div className={styles.filterGroup}>
              <div className={styles.groupHeader}>
                <span className={styles.groupTitle}>Sort By</span>
              </div>
              <select
                value={sortBy}
                onChange={(e) => {
                  setFilters({ sort: e.target.value, page: '1' });
                }}
                className={styles.sidebarSortSelect}
              >
                <option value="featured">Featured & Popular</option>
                <option value="newest">Newest Arrivals</option>
                <option value="price-low">Price: Low to High</option>
                <option value="price-high">Price: High to Low</option>
                <option value="rating">Highest Rated</option>
              </select>
            </div>

            {/* Price Filter */}
            <div className={styles.filterGroup}>
              <div className={styles.groupHeader}>
                <span className={styles.groupTitle}>Max Price</span>
                <span className={styles.priceValue}>₹{maxPrice.toLocaleString()}</span>
              </div>
              <input
                type="range"
                min={200}
                max={6000}
                step={50}
                value={maxPrice}
                onChange={(e) => {
                  priceSlider.change(e.target.value);
                }}
                className={styles.rangeSlider}
              />
              <div className={styles.rangeLabels}>
                <span>₹200</span>
                <span>₹6,000</span>
              </div>
            </div>

            {/* Subcategories in Sidebar */}
            {availableSubcategories.length > 0 && (
              <div className={styles.filterGroup}>
                <div className={styles.groupHeader}>
                  <span className={styles.groupTitle}>Subcategories</span>
                </div>
                <div className={styles.checkList}>
                  {availableSubcategories.map((sub) => {
                    const checked = sub.slug === subcategorySlug || sub.id === targetSlug;
                    return (
                      <SubcategoryCheckbox
                        key={sub.id}
                        name={sub.name}
                        checked={checked}
                        // Unticking the current one goes back to the main category
                        href={checked ? mainCategoryPath : `${mainCategoryPath}/${sub.slug}`}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {/* Options Filter */}
            <div className={styles.filterGroup}>
              <div className={styles.groupHeader}>
                <span className={styles.groupTitle}>Options</span>
              </div>
              <div className={styles.checkList}>
                <label className={styles.checkLabel}>
                  <input
                    type="checkbox"
                    checked={inStockOnly}
                    onChange={(e) => {
                      setFilters({ inStock: e.target.checked ? '1' : '', page: '1' });
                    }}
                    className={styles.checkbox}
                  />
                  <span className={styles.checkText}>In Stock Only</span>
                </label>
                {hasRatings && (
                  <label className={styles.checkLabel}>
                    <input
                      type="checkbox"
                      checked={minRating === TOP_RATING}
                      onChange={(e) => {
                        setFilters({ minRating: e.target.checked ? String(TOP_RATING) : '0', page: '1' });
                      }}
                      className={styles.checkbox}
                    />
                    <span className={styles.checkText}>4.5★ & Above</span>
                  </label>
                )}
              </div>
            </div>
          </div>

          {/* Sticky Mobile Apply Footer */}
          <div className={styles.mobileFilterFooter}>
            <button
              type="button"
              onClick={() => setMobileFilterOpen(false)}
              className={styles.applyFilterBtn}
            >
              Apply Filters ({totalProducts})
            </button>
          </div>
        </aside>

        {/* Content Area */}
        <div className={styles.contentArea}>
          {/* Toolbar Row */}
          <div className={styles.toolbar}>
            <div className={styles.toolbarSearch}>
              <Search size={15} className={styles.toolbarSearchIcon} />
              <input
                type="text"
                placeholder="Search category products..."
                value={searchQuery}
                onChange={(e) => search.change(e.target.value)}
                className={styles.toolbarSearchInput}
              />
              {searchQuery && (
                <button
                  onClick={() => {
                    search.reset('');
                    setFilters({ q: '' });
                  }}
                  className={styles.toolbarSearchClear}
                  aria-label="Clear search"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className={styles.sortWrapper}>
              <label htmlFor="sortSelect" className={styles.sortLabel}>SORT BY:</label>
              <select
                id="sortSelect"
                value={sortBy}
                onChange={(e) => {
                  setFilters({ sort: e.target.value, page: '1' });
                }}
                className={styles.sortSelect}
              >
                <option value="featured">Featured</option>
                <option value="newest">Newest</option>
                <option value="price-low">Price: Low–High</option>
                <option value="price-high">Price: High–Low</option>
                <option value="rating">Top Rated</option>
              </select>
            </div>

            <button
              onClick={() => setMobileFilterOpen(true)}
              className={styles.mobileFilterToggle}
              aria-label="Open filters"
            >
              <SlidersHorizontal size={20} strokeWidth={2} color="#211C15" />
              {activeFilterCount > 0 && (
                <span className={styles.activePill}>{activeFilterCount}</span>
              )}
            </button>
          </div>

          {/* Error Message */}
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-4 text-sm flex items-center justify-between">
              <span>{error}</span>
              <button onClick={() => productsQuery.refetch()} className="underline font-semibold ml-4">
                Retry
              </button>
            </div>
          )}

          {/* Product Grid / Skeletons / Empty State */}
          {loading ? (
            <div className={styles.productGrid}>
              {Array.from({ length: 8 }).map((_, idx) => (
                <div key={idx} className="bg-white rounded-xl p-3 flex flex-col gap-3">
                  <Skeleton className="w-full aspect-square rounded-lg" />
                  <Skeleton className="w-3/4 h-4 rounded-md" />
                  <Skeleton className="w-1/2 h-5 rounded-md" />
                </div>
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className={styles.emptyState}>
              <RotateCcw size={32} className={styles.emptyIcon} />
              <h3 className={styles.emptyTitle}>No products found</h3>
              <p className={styles.emptySubtitle}>
                {activeFilterCount > 0
                  ? "Try adjusting your filters, price range, or search query."
                  : "We are stocking new products in this category soon."}
              </p>
              {activeFilterCount > 0 && (
                <button onClick={clearAllFilters} className={styles.resetBtn}>
                  Clear All Filters
                </button>
              )}
            </div>
          ) : (
            <>
              <div className={styles.productGrid}>
                {products.map((product, index) => (
                  <ProductCard key={product.variantId ? `${product.id}-${product.variantId}` : product.id} product={product as any} layout="grid" index={index} />
                ))}
              </div>

              {/* Pagination Controls */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 mt-8 py-4">
                  <button
                    onClick={() => goToPage(currentPage - 1)}
                    disabled={currentPage <= 1}
                    className="flex items-center gap-1 px-4 py-2 rounded-xl border border-stone-300 text-stone-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-stone-100 font-medium text-sm transition"
                  >
                    <ChevronLeft size={16} /> Previous
                  </button>
                  <div className="flex items-center gap-1.5">
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                      <button
                        key={pageNum}
                        onClick={() => goToPage(pageNum)}
                        className={`w-9 h-9 rounded-xl font-semibold text-sm transition ${
                          currentPage === pageNum
                            ? 'bg-[#F99205] text-white shadow-sm'
                            : 'border border-stone-300 text-stone-700 hover:bg-stone-100'
                        }`}
                      >
                        {pageNum}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => goToPage(currentPage + 1)}
                    disabled={currentPage >= totalPages}
                    className="flex items-center gap-1 px-4 py-2 rounded-xl border border-stone-300 text-stone-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-stone-100 font-medium text-sm transition"
                  >
                    Next <ChevronRight size={16} />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
