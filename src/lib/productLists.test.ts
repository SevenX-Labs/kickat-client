import { describe, expect, it } from 'vitest';
import type { Category } from '@/types/category';
import type { BackendProduct } from '@/types/product';
import { categoryIdsOf, findCategory, listProducts, listRelatedProducts } from './productLists';

const product = (id: string, more: Partial<BackendProduct> = {}) =>
  ({ id, name: id, slug: `${id}-slug`, price: 100, stock: 1, rating: 0, reviewsCount: 0, categoryId: 'food',
    createdAt: '2026-01-01T00:00:00.000Z', ...more }) as BackendProduct;
const ids = (result: { products: BackendProduct[] }) => result.products.map((p) => p.id);
const page = { page: 1, limit: 12 };

describe('listProducts', () => {
  const all = [
    product('b', { price: 300, reviewsCount: 5 }),
    product('a', { price: 100, stock: 0, brand: 'Drools' }),
    product('new', { price: 200, createdAt: '2026-02-01T00:00:00.000Z' }),
    product('toy', { price: 50, categoryId: 'toys', petSpecies: 'CAT' }),
  ];

  it('puts equal products newest first, then by id, as the API does', () => {
    expect(ids(listProducts(all, { ...page, sort: 'popularity' }))).toEqual(['b', 'new', 'a', 'toy']);
    expect(ids(listProducts(all, page))).toEqual(['new', 'a', 'b', 'toy']);
  });

  it('sorts by price', () => {
    expect(ids(listProducts(all, { ...page, sort: 'price_asc' }))).toEqual(['toy', 'a', 'new', 'b']);
    expect(ids(listProducts(all, { ...page, sort: 'price_desc' }))).toEqual(['b', 'new', 'a', 'toy']);
  });

  it('filters by category, highest price, stock, pet and text', () => {
    expect(ids(listProducts(all, { ...page, categoryIds: new Set(['toys']) }))).toEqual(['toy']);
    expect(ids(listProducts(all, { ...page, priceMax: 100 }))).toEqual(['a', 'toy']);
    expect(ids(listProducts(all, { ...page, inStock: true }))).toEqual(['new', 'b', 'toy']);
    expect(ids(listProducts(all, { ...page, petSpecies: 'cat' }))).toEqual(['toy']);
    expect(ids(listProducts(all, { ...page, text: ' DROOLS ' }))).toEqual(['a']);
  });

  it('gives one page and the total', () => {
    const second = listProducts(all, { page: 2, limit: 3 });
    expect(ids(second)).toEqual(['toy']);
    expect(second.meta).toEqual({ total: 4, page: 2, limit: 3, totalPages: 2 });
  });
});

describe('listRelatedProducts', () => {
  const all = [
    product('main', { petSpecies: 'DOG' }),
    product('same-category', { rating: 4 }),
    product('same-pet', { categoryId: 'toys', petSpecies: 'DOG', rating: 5 }),
    product('other', { categoryId: 'toys', petSpecies: 'CAT' }),
  ];

  it('finds the same category or pet, best rated first, without the product itself', () => {
    expect(listRelatedProducts(all, 'main', 4).map((p) => p.id)).toEqual(['same-pet', 'same-category']);
    expect(listRelatedProducts(all, 'main-slug', 1)).toHaveLength(1);
    expect(listRelatedProducts(all, 'missing', 4)).toEqual([]);
  });

  it('does not treat two products without a pet as related', () => {
    expect(listRelatedProducts([product('x'), product('y', { categoryId: 'toys' })], 'x', 4)).toEqual([]);
  });
});

describe('findCategory', () => {
  const tree = [{ id: 'd', slug: 'dogs', name: 'Dogs', children: [{ id: 'f', slug: 'dog-food', name: 'Food' }] }] as Category[];

  it('also finds the singular or plural, and subcategories', () => {
    expect(findCategory(tree, 'dog')?.id).toBe('d');
    expect(findCategory(tree, 'dog-food')?.id).toBe('f');
    expect(findCategory(tree, 'bird')).toBeUndefined();
  });

  it('counts the subcategories as part of a category', () => {
    expect([...categoryIdsOf(tree[0])]).toEqual(['d', 'f']);
  });
});
