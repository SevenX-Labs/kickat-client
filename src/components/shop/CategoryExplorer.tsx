"use client";

import { Suspense, useMemo } from 'react';
import Image from 'next/image';
import SafeImage from '@/components/ui/SafeImage';
import Link from 'next/link';
import ProductCard from '../common/ProductCard/ProductCard';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  Star,
  LayoutGrid,
  List,
  ShoppingBag,
  RotateCcw,
  ArrowLeft,
  ArrowRight,
  Filter,
  Check,
  Sparkles,
  Loader2,
} from 'lucide-react';
import { useCategories, useCategoryProducts, useProducts } from '@/hooks/queries';
import { NO_PARAMS, toPageNumber, useUrlFilters } from '@/hooks/useUrlFilters';
import { EXPLORER_QUERY } from '@/lib/queryKeys';
import { Category } from '@/types/category';
import { mapBackendProductListToCards, type ProductCardData } from '@/types/product';
import { Skeleton } from '@/components/ui/Skeleton';
import styles from './CategoryExplorer.module.css';

const AVAILABLE_SIZES = ['S', 'M', 'L', 'XL', '2XL'];
const COLOR_SWATCHES = [
  { name: 'Amber', hex: '#E7A03B' },
  { name: 'Forest', hex: '#333F2B' },
  { name: 'Ink', hex: '#211C15' },
  { name: 'Orange', hex: '#F99205' },
];

const ITEMS_PER_PAGE = EXPLORER_QUERY.limit;
const NO_CATEGORIES: Category[] = [];

const PET_SPECIES: Record<string, string | undefined> = {
  dog: 'dog',
  dogs: 'dog',
  cat: 'cat',
  cats: 'cat',
  fish: 'fish',
  bird: 'bird',
  birds: 'bird',
};


interface CategoryExplorerProps {
  initialMainCat?: string;
  initialSubCat?: string;
}

/** The sort names used in the URL and the drop-downs, as the API calls them */
const API_SORT: Record<string, string> = {
  'price-low': 'price_asc',
  'price-high': 'price_desc',
  rating: 'rating',
  newest: 'newest',
};

const FILTER_DEFAULTS = { sort: 'featured', view: 'grid', size: '', color: '', page: '1' };

/** Reads the filters from the URL. The fallback keeps the page's text in the static HTML. */
export function CategoryExplorer(props: CategoryExplorerProps) {
  return (
    <Suspense fallback={<Explorer {...props} params={NO_PARAMS} />}>
      <ExplorerWithFilters {...props} />
    </Suspense>
  );
}

function ExplorerWithFilters(props: CategoryExplorerProps) {
  return <Explorer {...props} params={useSearchParams()} />;
}

function Explorer({
  initialMainCat = 'dog',
  initialSubCat = 'all',
  params,
}: CategoryExplorerProps & { params: typeof NO_PARAMS }) {
  const router = useRouter();
  const pathname = usePathname();
  const { filters, setFilters } = useUrlFilters(FILTER_DEFAULTS, params);

  // The rail switches category by changing the URL only, so the URL decides what is shown
  const slugInUrl = pathname.match(/^\/categor(?:y|ies)\/([^/]+)/)?.[1];
  const selectedMainCat = slugInUrl ? decodeURIComponent(slugInUrl) : initialMainCat;
  const selectedSubCat = initialSubCat;
  const selectedSize = filters.size || null;
  const selectedColor = filters.color || null;
  const sortBy = filters.sort;
  const viewMode = filters.view === 'list' ? 'list' : 'grid';
  const currentPage = toPageNumber(filters.page);

  const treeQuery = useCategories();
  const categoriesTree = treeQuery.data ?? NO_CATEGORIES;
  const categoriesLoading = treeQuery.isPending;

  // Active Main Category Object
  const activeMainCatObj = useMemo(() => {
    if (categoriesTree.length === 0) {
      return {
        id: 'all',
        name: 'All Categories',
        slug: 'all',
        imageUrl: null,
        children: [],
      };
    }

    if (selectedMainCat === 'all') {
      const allSubcats = categoriesTree.flatMap((c) => c.children || []);
      return {
        id: 'all',
        name: 'All Categories',
        slug: 'all',
        imageUrl: null,
        children: allSubcats,
      };
    }

    const normCat = selectedMainCat.toLowerCase();
    const found = categoriesTree.find(
      (c) => c.slug.toLowerCase() === normCat ||
             c.id === selectedMainCat ||
             (c.slug === 'dog' && (normCat === 'dogs' || normCat === 'dog')) ||
             (c.slug === 'cat' && (normCat === 'cats' || normCat === 'cat')) ||
             (c.slug === 'fish' && (normCat === 'fish' || normCat === 'fishes')) ||
             (c.slug === 'birds' && (normCat === 'bird' || normCat === 'birds')) ||
             c.slug.toLowerCase().replace(/s$/, '') === normCat.replace(/s$/, '')
    );

    if (found) {
      return found;
    }

    return categoriesTree[0] || {
      id: selectedMainCat,
      name: selectedMainCat.charAt(0).toUpperCase() + selectedMainCat.slice(1),
      slug: selectedMainCat,
      imageUrl: null,
      children: [],
    };
  }, [selectedMainCat, categoriesTree]);

  // Active Sub Category Object
  const activeSubCatObj = useMemo(() => {
    if (selectedSubCat === 'all') return null;
    const normSub = selectedSubCat.toLowerCase();
    return (activeMainCatObj.children || []).find(
      (s) => s.slug.toLowerCase() === normSub ||
             s.id === selectedSubCat ||
             s.slug.toLowerCase().replace(/s$/, '') === normSub.replace(/s$/, '')
    ) || null;
  }, [activeMainCatObj, selectedSubCat]);

  const hasSubcategories = Boolean(activeMainCatObj.children && activeMainCatObj.children.length > 0);

  // Products are listed only once there are no subcategories left to choose from
  const showsProducts = !categoriesLoading && (selectedSubCat !== 'all' || !hasSubcategories);
  const targetCat = selectedSubCat !== 'all' ? selectedSubCat : selectedMainCat;
  const query = {
    ...EXPLORER_QUERY,
    page: currentPage,
    ...(API_SORT[sortBy] && { sort: API_SORT[sortBy] }),
  };
  const inCategoryQuery = useCategoryProducts(targetCat, query, showsProducts && targetCat !== 'all');
  // Without a matching category, fall back to every product for that kind of pet
  const needsFallback =
    showsProducts &&
    selectedSubCat === 'all' &&
    (targetCat === 'all' || inCategoryQuery.isError || inCategoryQuery.data === null);
  const fallbackQuery = useProducts(
    { ...query, petSpecies: PET_SPECIES[selectedMainCat.toLowerCase()] },
    needsFallback,
  );
  const productsQuery = needsFallback ? fallbackQuery : inCategoryQuery;
  const loading = productsQuery.isPending;

  const cards: Array<ProductCardData & { sizes?: string[]; color?: string }> =
    mapBackendProductListToCards(productsQuery.data?.products ?? []);
  const products = cards.filter(
    (p) =>
      (!selectedSize || p.sizes?.includes(selectedSize)) &&
      (!selectedColor || p.color === selectedColor),
  );
  const totalCount = productsQuery.data?.meta?.total || products.length;
  const totalPages = productsQuery.data?.meta?.totalPages || 1;

  const goToPage = (page: number) => setFilters({ page: String(page) }, { push: true });

  // Handlers with URL synchronization
  const openMainCategory = (catSlug: string) => {
    const basePath = pathname.startsWith('/categories') ? '/categories' : '/category';
    window.history.pushState(null, '', `${basePath}/${catSlug}`);
  };
  const handleMainCategoryClick = openMainCategory;
  const handleBackToSubCategories = () => openMainCategory(selectedMainCat);

  const subCategoryPath = (subSlug: string) =>
    `/category/${activeMainCatObj.slug || selectedMainCat}/${subSlug}`;

  const resetFilters = () => setFilters(FILTER_DEFAULTS);

  return (
    <div className={styles.pageWrapper}>
      <div className={styles.container}>
        
        {/* Master 2-Step Browsing Layout */}
        <div className={styles.masterLayout}>
          
          {/* LEFT SIDEBAR: Categories Rail or Filter Panel */}
          <aside className={styles.sidebar}>
            
            {/* Step 2 Back Button at top of sidebar when viewing subcategory products */}
            {selectedSubCat !== 'all' && (
              <button
                onClick={handleBackToSubCategories}
                className={styles.backToSubCatsBtn}
              >
                <ArrowLeft size={16} /> Back to {activeMainCatObj.name}
              </button>
            )}

            {/* Sidebar Rail Header */}
            <div className={styles.railHeader}>
              <span className={styles.railHeaderTitle}>CATEGORIES</span>
            </div>

            <div className={styles.categoriesRail}>
              {/* All Categories Item */}
              <button
                key="all-cats"
                onClick={() => handleMainCategoryClick('all')}
                className={`${styles.categoryRailItem} ${selectedMainCat === 'all' ? styles.categoryRailItemActive : ''}`}
              >
                <div className={styles.railItemIcon}>
                  <div className={styles.allAvatarWrap}>
                    <LayoutGrid size={18} />
                  </div>
                </div>
                <span className={styles.categoryRailLabel}>All</span>
              </button>

              {/* Dynamic Categories from Backend Tree */}
              {categoriesLoading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <div key={idx} className="flex flex-col items-center gap-1 p-2">
                    <Skeleton style={{ width: 44, height: 44, borderRadius: 999 }} />
                    <Skeleton style={{ width: 36, height: 12 }} />
                  </div>
                ))
              ) : (
                categoriesTree.map((cat) => {
                  const isActive =
                    selectedMainCat.toLowerCase() === cat.slug.toLowerCase() ||
                    selectedMainCat === cat.id ||
                    (cat.slug === 'dog' && (selectedMainCat.toLowerCase() === 'dogs' || selectedMainCat.toLowerCase() === 'dog')) ||
                    (cat.slug === 'cat' && (selectedMainCat.toLowerCase() === 'cats' || selectedMainCat.toLowerCase() === 'cat')) ||
                    (cat.slug === 'birds' && (selectedMainCat.toLowerCase() === 'bird' || selectedMainCat.toLowerCase() === 'birds'));

                  return (
                    <button
                      key={cat.id || cat.slug}
                      onClick={() => handleMainCategoryClick(cat.slug)}
                      className={`${styles.categoryRailItem} ${isActive ? styles.categoryRailItemActive : ''}`}
                    >
                      <div className={styles.railItemIcon}>
                        {cat.imageUrl ? (
                          <div className={styles.categoryImageWrap}>
                            <SafeImage
                              src={cat.imageUrl}
                              categoryName={cat.name}
                              alt={cat.name}
                              fill
                              sizes="44px"
                              style={{ objectFit: 'cover' }}
                            />
                          </div>
                        ) : (
                          <div className={styles.allAvatarWrap}>
                            <LayoutGrid size={18} />
                          </div>
                        )}
                      </div>
                      <span className={styles.categoryRailLabel}>{cat.name}</span>
                    </button>
                  );
                })
              )}
            </div>

            {/* In Step 2 (Product list view), render Size & Color filters below Rail */}
            {selectedSubCat !== 'all' && (
              <div className={styles.filterWidgets}>
                <div className={styles.widgetDivider} />

                {/* Size Filter */}
                <div className={styles.filterWidgetGroup}>
                  <span className={styles.filterWidgetTitle}>Size</span>
                  <div className={styles.sizeOptionsGrid}>
                    {AVAILABLE_SIZES.map((size) => (
                      <button
                        key={size}
                        onClick={() => setFilters({ size: selectedSize === size ? '' : size })}
                        className={`${styles.sizeBtn} ${selectedSize === size ? styles.sizeBtnActive : ''}`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Color Swatch Filter */}
                <div className={styles.filterWidgetGroup}>
                  <span className={styles.filterWidgetTitle}>Color</span>
                  <div className={styles.colorSwatchesGrid}>
                    {COLOR_SWATCHES.map((col) => (
                      <button
                        key={col.name}
                        onClick={() => setFilters({ color: selectedColor === col.name ? '' : col.name })}
                        className={`${styles.colorSwatch} ${selectedColor === col.name ? styles.colorSwatchActive : ''}`}
                        style={{ backgroundColor: col.hex }}
                        title={col.name}
                      />
                    ))}
                  </div>
                </div>

                {(selectedSize || selectedColor) && (
                  <button onClick={resetFilters} className={styles.sidebarResetBtn}>
                    Clear Filters
                  </button>
                )}
              </div>
            )}

          </aside>

          {/* MAIN CONTENT AREA */}
          <main className={styles.mainContent}>
            
            {/* Active Header Section */}
            <div className={styles.contentHeader}>
              <div className={styles.headerTitleWrap}>
                <span className={styles.headerSubtitle}>
                  {selectedSubCat === 'all' && hasSubcategories ? 'SUBCATEGORIES' : 'PRODUCTS'}
                </span>
                <h1 className={styles.headerTitle}>
                  {activeSubCatObj ? activeSubCatObj.name : activeMainCatObj.name}
                </h1>
              </div>
            </div>

            {/* ── STEP 1: SUBCATEGORIES GRID VIEW (Shown when main category is selected and has subcategories) ── */}
            {selectedSubCat === 'all' && hasSubcategories && (
              <div className={styles.subCategorySection}>
                <div className={styles.subCategoryGrid}>
                  {(activeMainCatObj.children || []).map((sub) => (
                    <Link
                      key={sub.id || sub.slug}
                      href={subCategoryPath(sub.slug)}
                      className={styles.subCategoryCard}
                    >
                      <div className={styles.subCardImgWrap}>
                        <div className={styles.subCardImgInner}>
                          {sub.imageUrl ? (
                            <SafeImage
                              src={sub.imageUrl}
                              categoryName={sub.name}
                              alt={sub.name}
                              fill
                              sizes="(max-width: 768px) 140px, 160px"
                              style={{ objectFit: 'contain' }}
                              className={styles.subCardImg}
                            />
                          ) : (
                            <LayoutGrid size={28} className="text-stone-400 m-auto" />
                          )}
                        </div>
                      </div>
                      <div className={styles.subCardInfo}>
                        <h2 className={styles.subCardTitle}>{sub.name}</h2>
                        <span className={styles.subCardLink}>
                          Explore <ArrowRight className={styles.linkArrow} size={14} />
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* ── STEP 2: PRODUCT LISTING VIEW (Shown if category has no nested subcategories) ── */}
            {(selectedSubCat !== 'all' || !hasSubcategories) && (
              <div className={`${styles.productListingSection} ${styles.viewTransition}`}>
                
                {/* Horizontal Subcategory Pill Switcher (Only if subcategories exist) */}
                {hasSubcategories && (
                  <div className={styles.subPillsBar}>
                    <span className={styles.subBarLabel}>SUBCATEGORIES:</span>
                    <div className={styles.subPillsScroll}>
                      <button
                        onClick={handleBackToSubCategories}
                        className={styles.subPill}
                      >
                        All {activeMainCatObj.name}
                      </button>
                      {(activeMainCatObj.children || []).map((sub) => (
                        <button
                          key={sub.id || sub.slug}
                          onClick={() => router.push(subCategoryPath(sub.slug))}
                          className={`${styles.subPill} ${selectedSubCat === sub.slug ? styles.subPillActive : ''}`}
                        >
                          {sub.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Toolbar Row */}
                {!loading && products.length > 0 && (
                  <div className={styles.toolbar}>
                  <div className={styles.toolbarLeft}>
                    <div className={styles.toolbarViews}>
                      <button
                        onClick={() => setFilters({ view: 'grid' })}
                        className={`${styles.viewBtn} ${viewMode === 'grid' ? styles.viewBtnActive : ''}`}
                        title="Grid View"
                      >
                        <LayoutGrid size={16} />
                      </button>
                      <button
                        onClick={() => setFilters({ view: 'list' })}
                        className={`${styles.viewBtn} ${viewMode === 'list' ? styles.viewBtnActive : ''}`}
                        title="List View"
                      >
                        <List size={16} />
                      </button>
                    </div>

                    <div className={styles.resultsText}>
                      Showing <strong>{products.length > 0 ? (currentPage - 1) * ITEMS_PER_PAGE + 1 : 0} – {Math.min(currentPage * ITEMS_PER_PAGE, totalCount || products.length)}</strong> of <strong>{totalCount || products.length}</strong> results
                    </div>
                  </div>

                  <div className={styles.sortBlock}>
                    <label className={styles.sortLabel}>SORT BY:</label>
                    <select
                      value={sortBy}
                      onChange={(e) => {
                        setFilters({ sort: e.target.value, page: '1' });
                      }}
                      className={styles.sortSelect}
                    >
                      <option value="featured">Featured & Popular</option>
                      <option value="newest">Newest</option>
                      <option value="price-low">Price: Low to High</option>
                      <option value="price-high">Price: High to Low</option>
                      <option value="rating">Highest Rated</option>
                    </select>
                  </div>
                </div>
                )}

                {/* Product Grid / List */}
                {loading ? (
                  <div className={styles.productGrid}>
                    {Array.from({ length: 6 }).map((_, idx) => (
                      <div key={idx} style={{ height: 320, background: '#FAF7F2', borderRadius: 16, border: '1px solid #EBE5DB', padding: 16 }}>
                        <Skeleton style={{ height: 180, width: '100%', borderRadius: 12, marginBottom: 12 }} />
                        <Skeleton style={{ height: 20, width: '80%', marginBottom: 8 }} />
                        <Skeleton style={{ height: 24, width: '40%' }} />
                      </div>
                    ))}
                  </div>
                ) : products.length === 0 ? (
                  <div className={styles.emptyState}>
                    <RotateCcw size={36} className={styles.emptyIcon} />
                    <h3 className={styles.emptyTitle}>No products found</h3>
                    <p className={styles.emptySubtitle}>We are stocking new products in this category soon.</p>
                    {(selectedSize || selectedColor) && (
                      <button onClick={resetFilters} className={styles.resetBtn}>
                        Reset Filters
                      </button>
                    )}
                  </div>
                ) : (
                  <div
                    className={
                      viewMode === 'grid' ? styles.productGrid : styles.productList
                    }
                  >
                    {products.map((product, index) => (
                      <ProductCard key={product.variantId ? `${product.id}-${product.variantId}` : product.id} product={product} index={index} />
                    ))}
                  </div>
                )}

                {/* Pagination */}
                {totalPages > 1 && !loading && (
                  <div className={styles.pagination}>
                    <button
                      disabled={currentPage === 1}
                      onClick={() => goToPage(currentPage - 1)}
                      className={styles.pageArrow}
                    >
                      «
                    </button>
                    {Array.from({ length: totalPages }, (_, idx) => {
                      const pageNum = idx + 1;
                      return (
                        <button
                          key={pageNum}
                          onClick={() => goToPage(pageNum)}
                          className={`${styles.pageNum} ${currentPage === pageNum ? styles.pageActive : ''}`}
                        >
                          {pageNum}
                        </button>
                      );
                    })}
                    <button
                      disabled={currentPage === totalPages}
                      onClick={() => goToPage(currentPage + 1)}
                      className={styles.pageArrow}
                    >
                      »
                    </button>
                  </div>
                )}
              </div>
            )}

          </main>
        </div>
      </div>
    </div>
  );
}
