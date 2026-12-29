"use client";

import { useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Search,
  ArrowLeft,
  Clock,
  TrendingUp,
  X,
  SlidersHorizontal,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Filter,
  Sparkles,
  RotateCcw,
  AlertCircle,
  ShoppingBag,
} from 'lucide-react';
import { searchService } from '@/services/searchService';
import { useProductSearch, useRecentSearches, useTrendingSearches } from '@/hooks/queries';
import { toPageNumber, useUrlFilters } from '@/hooks/useUrlFilters';
import { SearchSort } from '@/types/search';
import ProductCard from '@/components/common/ProductCard/ProductCard';
import { Skeleton } from '@/components/ui/Skeleton';
import { mapBackendProductListToCards } from '@/types/product';
import styles from './Search.module.css';
import { getUserFriendlyErrorMessage } from '@/lib/errors';

const FILTER_DEFAULTS = { q: '', sort: 'relevance', page: '1' };

function SearchPageContent() {
  const searchParams = useSearchParams();
  const { filters, setFilters } = useUrlFilters(FILTER_DEFAULTS, searchParams);
  const activeQuery = filters.q.trim();
  const sortBy = filters.sort as SearchSort;
  const currentPage = toPageNumber(filters.page);

  // What is typed becomes a search on submit; Back and new searches update the box
  const [query, setQuery] = useState(filters.q);
  const [seenQuery, setSeenQuery] = useState(filters.q);
  if (filters.q !== seenQuery) {
    setSeenQuery(filters.q);
    setQuery(filters.q);
  }

  const { data: trendingSearches = [] } = useTrendingSearches();
  const { data: recentSearches = [], refetch: refetchRecent } = useRecentSearches();
  const [isDeletingRecent, setIsDeletingRecent] = useState<string | null>(null);

  const results = useProductSearch({
    q: activeQuery,
    page: currentPage,
    limit: 12,
    sort: sortBy,
    categoryId: searchParams.get('categoryId') || undefined,
  });
  const products = results.data?.products ?? [];
  const totalResults = results.data?.pagination?.total ?? 0;
  const totalPages = results.data?.pagination?.totalPages ?? 1;
  const isLoading = results.isPending;
  const error = results.isError ? getUserFriendlyErrorMessage(results.error, 'Search failed. Please try again.') : null;

  const search = (term: string) => setFilters({ q: term, page: '1' }, { push: true });

  const clearSearch = () => {
    setQuery('');
    setFilters({ q: '', page: '1' });
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim() && query.trim() !== activeQuery) search(query.trim());
  };

  const handleSelectKeyword = (keyword: string) => {
    setQuery(keyword);
    search(keyword);
  };

  const handleDeleteRecent = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setIsDeletingRecent(id);
    try {
      await searchService.deleteRecentSearch(id);
      await refetchRecent();
    } catch (err) {
      console.warn('Could not delete recent query:', err);
    } finally {
      setIsDeletingRecent(null);
    }
  };

  const handleSortChange = (sort: SearchSort) => setFilters({ sort, page: '1' });

  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && newPage <= totalPages) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setFilters({ page: String(newPage) }, { push: true });
    }
  };

  return (
    <main className={styles.main}>
      {/* Search Header Bar */}
      <header className={styles.header}>
        <Link href="/" className={styles.backBtn} aria-label="Go Back">
          <ArrowLeft size={20} />
        </Link>
        <form className={styles.searchBar} onSubmit={handleFormSubmit}>
          <Search size={20} className={styles.searchIcon} />
          <input
            type="text"
            className={styles.searchInput}
            placeholder="Search for pet food, toys, bowls, vitamins..."
            value={query}
            onChange={(e) => {
              if (e.target.value) setQuery(e.target.value);
              else clearSearch();
            }}
            autoFocus
          />
          {query && (
            <button
              type="button"
              className={styles.clearBtn}
              onClick={clearSearch}
              aria-label="Clear search"
            >
              <X size={16} />
            </button>
          )}
        </form>
      </header>

      <div className={styles.container}>
        {/* State 1: No Query Entered (Show Recent & Trending Search Pills) */}
        {!activeQuery ? (
          <div>
            {recentSearches.length > 0 && (
              <div className={styles.section}>
                <h2 className={styles.sectionTitle}>
                  <Clock size={18} color="#F99205" />
                  <span>Recent Searches</span>
                </h2>
                <div className={styles.pillContainer}>
                  {recentSearches.map((item) => (
                    <div
                      key={item.id}
                      className={`${styles.pill} ${styles.recentPill}`}
                      onClick={() => handleSelectKeyword(item.query)}
                    >
                      <span>{item.query}</span>
                      <button
                        type="button"
                        className={styles.pillDeleteBtn}
                        onClick={(e) => handleDeleteRecent(e, item.id)}
                        disabled={isDeletingRecent === item.id}
                        aria-label={`Remove ${item.query} from recent`}
                      >
                        {isDeletingRecent === item.id ? (
                          <Loader2 size={12} className="animate-spin" />
                        ) : (
                          <X size={12} />
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className={styles.section}>
              <h2 className={styles.sectionTitle}>
                <TrendingUp size={18} color="#F99205" />
                <span>Trending Now</span>
              </h2>
              <div className={styles.pillContainer}>
                {(trendingSearches.length > 0
                  ? trendingSearches
                  : ['Dog food', 'Cat toys', 'Natural Chew', 'Stainless bowl', 'Leash & Harness']
                ).map((item) => (
                  <div
                    key={item}
                    className={styles.pill}
                    onClick={() => handleSelectKeyword(item)}
                  >
                    <Search size={13} color="#888" style={{ marginRight: 6 }} />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* State 2: Query Active (Show Live Search Results) */
          <div className={styles.section}>
            {/* Toolbar: Query summary & Sort Controls */}
            <div className={styles.resultsToolbar}>
              <div>
                <h2 className={styles.resultsTitle}>
                  Results for &ldquo;<span style={{ color: '#F99205' }}>{activeQuery}</span>&rdquo;
                </h2>
                <span className={styles.resultsCount}>
                  {isLoading ? 'Searching...' : `${totalResults} ${totalResults === 1 ? 'item' : 'items'} found`}
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                {/* Sort Dropdown */}
                <div className={styles.sortWrapper}>
                  <label htmlFor="search-sort" className={styles.sortLabel}>Sort by:</label>
                  <select
                    id="search-sort"
                    className={styles.sortSelect}
                    value={sortBy}
                    onChange={(e) => handleSortChange(e.target.value as SearchSort)}
                  >
                    <option value="relevance">Relevance</option>
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                    <option value="rating">Top Rated</option>
                    <option value="newest">Newest Arrivals</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Error Message */}
            {error && (
              <div className={styles.errorBox}>
                <AlertCircle size={18} color="#DC2626" />
                <span>{error}</span>
                <button
                  type="button"
                  className={styles.retryBtn}
                  onClick={() => results.refetch()}
                >
                  Retry
                </button>
              </div>
            )}

            {/* Loading Skeletons */}
            {isLoading ? (
              <div className={styles.resultsGrid}>
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} style={{ borderRadius: 16, overflow: 'hidden' }}>
                    <Skeleton style={{ height: 260, width: '100%', borderRadius: 16, marginBottom: 12 }} />
                    <Skeleton style={{ height: 20, width: '80%', marginBottom: 8 }} />
                    <Skeleton style={{ height: 16, width: '40%' }} />
                  </div>
                ))}
              </div>
            ) : products.length > 0 ? (
              <>
                {/* Products Grid */}
                <div className={styles.resultsGrid}>
                  {mapBackendProductListToCards(products as any).map((cardProduct, idx) => (
                    <ProductCard key={cardProduct.variantId ? `${cardProduct.id}-${cardProduct.variantId}` : cardProduct.id || idx} product={cardProduct} index={idx} />
                  ))}
                </div>

                {/* Pagination Controls */}
                {totalPages > 1 && (
                  <div className={styles.paginationRow}>
                    <button
                      type="button"
                      className={styles.pageBtn}
                      disabled={currentPage <= 1}
                      onClick={() => handlePageChange(currentPage - 1)}
                      aria-label="Previous Page"
                    >
                      <ChevronLeft size={16} />
                      <span>Previous</span>
                    </button>

                    <div className={styles.pageIndicator}>
                      Page {currentPage} of {totalPages}
                    </div>

                    <button
                      type="button"
                      className={styles.pageBtn}
                      disabled={currentPage >= totalPages}
                      onClick={() => handlePageChange(currentPage + 1)}
                      aria-label="Next Page"
                    >
                      <span>Next</span>
                      <ChevronRight size={16} />
                    </button>
                  </div>
                )}
              </>
            ) : (
              /* Empty Search Results State */
              <div className={styles.emptyStateBox}>
                <div className={styles.emptyIconCircle}>
                  <Search size={32} color="#F99205" />
                </div>
                <h3 className={styles.emptyTitle}>No products found for &ldquo;{activeQuery}&rdquo;</h3>
                <p className={styles.emptySubtitle}>
                  Try checking your spelling, using more general search terms, or explore our curated categories.
                </p>
                <div style={{ marginTop: '1.5rem', display: 'flex', gap: '1rem', justifyContent: 'center' }}>
                  <Link href="/category" className={styles.exploreCategoryBtn}>
                    <ShoppingBag size={16} />
                    <span>Explore All Categories</span>
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div style={{ padding: '100px', textAlign: 'center' }}>Loading search...</div>}>
      <SearchPageContent />
    </Suspense>
  );
}
