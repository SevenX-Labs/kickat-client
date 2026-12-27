import type { QueryClient } from '@tanstack/react-query';
import { CONFIG } from '@/constants/config';
import type { Category } from '@/types/category';
import type { BackendProduct, BackendProductVariant } from '@/types/product';
import { GUEST_KEY, guardVipPrices } from './customerCache';
import { publicKeys } from './queryKeys';

/**
 * A small list of all products as a guest sees them, loaded in the background. Lists are shown
 * from it at once, and the API's own answer then replaces them. It never holds VIP prices.
 */

/** One product in the answer of GET /products/catalog. Empty fields are left out. */
export interface CatalogEntry extends Partial<Omit<BackendProduct, 'variants'>> {
  id: string;
  name: string;
  price: number;
  categoryId: string;
  /** The variant that stands for the product on its card */
  variant?: Partial<BackendProductVariant> & { id: string };
}

interface CatalogAnswer {
  version: string;
  products: CatalogEntry[];
}

interface SavedCatalog extends CatalogAnswer {
  format: number;
  savedAt: number;
}

const STORAGE_KEY = 'kickat_catalog';
/** Raise this when the shape of the entries changes; older saved copies are then thrown away */
const FORMAT = 1;
const MAX_AGE_MS = 24 * 60 * 60 * 1000;
/** A copy this new is not loaded again */
const FRESH_MS = 5 * 60 * 1000;

function isUsable(saved: Partial<SavedCatalog> | null): saved is SavedCatalog {
  const age = Date.now() - (saved?.savedAt ?? 0);
  return saved?.format === FORMAT && Array.isArray(saved.products) && age >= 0 && age < MAX_AGE_MS;
}

function readSaved(): SavedCatalog | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (isUsable(saved)) return saved;
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Blocked or damaged storage: go on without a saved copy
  }
  return undefined;
}

function save(answer: CatalogAnswer): void {
  try {
    const saved: SavedCatalog = { format: FORMAT, savedAt: Date.now(), ...answer };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch {
    // Blocked or full storage: this visit still has the catalogue in memory
  }
}

/** Turns an entry into the form that the lists of the API have. */
export function toBackendProduct(
  { variant, ...entry }: CatalogEntry,
  categories: ReadonlyMap<string, Category>,
): BackendProduct {
  const category = categories.get(entry.categoryId);
  return {
    stock: 0,
    rating: 0,
    reviewsCount: 0,
    type: 'SIMPLE',
    ...entry,
    ...(category && { category: { id: category.id, name: category.name, slug: category.slug } }),
    ...(variant && { variants: [{ stock: 0, productId: entry.id, ...variant }] }),
  } as BackendProduct;
}

export function toBackendProducts(entries: readonly CatalogEntry[], tree: readonly Category[]): BackendProduct[] {
  const categories = new Map(tree.flatMap((main) => [main, ...(main.children ?? [])]).map((c) => [c.id, c]));
  return entries.map((entry) => toBackendProduct(entry, categories));
}

let hasReadSaved = false;

/** The catalogue in memory, or else the copy saved by an earlier visit */
export function getCatalog(client: QueryClient): CatalogEntry[] | undefined {
  if (typeof window === 'undefined') return undefined;
  const loaded = client.getQueryData<CatalogEntry[]>(publicKeys.catalog);
  if (loaded || hasReadSaved) return loaded;
  hasReadSaved = true;
  const saved = readSaved();
  if (saved) client.setQueryData(publicKeys.catalog, saved.products, { updatedAt: saved.savedAt });
  return saved?.products;
}

interface Connection {
  saveData?: boolean;
  effectiveType?: string;
}

/** Then nothing is loaded in advance. */
export function isSlowOrMetered(): boolean {
  const { connection } = navigator as Navigator & { connection?: Connection };
  return Boolean(connection?.saveData || connection?.effectiveType?.includes('2g'));
}

export async function loadCatalog(client: QueryClient): Promise<void> {
  getCatalog(client);
  const loadedAt = client.getQueryState(publicKeys.catalog)?.dataUpdatedAt ?? 0;
  if (isSlowOrMetered() || Date.now() - loadedAt < FRESH_MS) return;
  try {
    // Without cookies or a login: this is the same for everyone
    const res = await fetch(`${CONFIG.API_BASE_URL}/products/catalog`, {
      credentials: 'omit',
      priority: 'low',
    } as RequestInit);
    if (!res.ok) return;
    const { version, products } = guardVipPrices(GUEST_KEY, (await res.json()) as CatalogAnswer);
    if (!Array.isArray(products)) return;
    client.setQueryData(publicKeys.catalog, products);
    save({ version, products });
  } catch {
    // Only makes lists faster, so nothing is lost
  }
}
