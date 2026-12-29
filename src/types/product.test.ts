import { describe, expect, it } from 'vitest';
import { BackendProduct, mapBackendProductListToCards, transformBackendProduct } from './product';

const variant = (id: string, over = {}) => ({
  id, productId: 'p1', name: id, price: 599, discountPrice: 167, stock: 5, ...over,
});
const product = (over = {}) =>
  ({ id: 'p1', name: 'Dog Collar', slug: 'dog-collar', type: 'VARIABLE', price: 700, stock: 0, rating: 0, reviewsCount: 0, ...over }) as unknown as BackendProduct;

describe('mapBackendProductListToCards', () => {
  it('lists a product with several variants once, without preselecting one', () => {
    const cards = mapBackendProductListToCards([
      product({ variants: [variant('small'), variant('medium', { isDefault: true }), variant('large')] }),
    ]);
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({
      name: 'Dog Collar', price: 167, originalPrice: 599, stock: 5, defaultVariantId: 'medium',
    });
    expect(cards[0].variantId).toBeUndefined();
  });

  it('shows an in-stock variant when the default is sold out', () => {
    const [card] = mapBackendProductListToCards([
      product({ variants: [variant('small', { isDefault: true, stock: 0 }), variant('large', { discountPrice: 200 })] }),
    ]);
    expect(card).toMatchObject({ defaultVariantId: 'large', price: 200, stock: 5 });
  });

  it('has no rating until there is a review', () => {
    const rated = (reviewsCount: number) =>
      mapBackendProductListToCards([product({ type: 'SIMPLE', rating: 4.5, reviewsCount })])[0].rating;
    expect(rated(0)).toBe(0);
    expect(rated(2)).toBe(4.5);
  });

  it('uses the only variant directly', () => {
    const [card] = mapBackendProductListToCards([product({ variants: [variant('one')] })]);
    expect(card.variantId).toBe('one');
  });

  it('keeps simple products and removes duplicate products', () => {
    const simple = product({ type: 'SIMPLE', stock: 3, variants: [] });
    const cards = mapBackendProductListToCards([simple, simple]);
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ price: 700, stock: 3 });
    expect(cards[0].defaultVariantId).toBeUndefined();
  });
});

describe('transformBackendProduct', () => {
  it.each([true, false, undefined])('passes on isReturnable: %s', (isReturnable) => {
    expect(transformBackendProduct(product({ isReturnable })).isReturnable).toBe(isReturnable);
  });
});
