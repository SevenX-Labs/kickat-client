import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import {
  GUEST_KEY,
  PUBLIC_KEY,
  customerKeyOf,
  dropOtherCustomers,
  guardVipPrices,
  keepPreviousFor,
} from './customerCache';

const VIP = customerKeyOf({ id: 'u1', isVip: true });
const NORMAL = customerKeyOf({ id: 'u1', isVip: false });
const response = {
  success: true,
  products: [{ id: 'p1', price: 1000, vipPrice: 600, variants: [{ id: 'v1', price: 1000, vipPrice: 550 }] }],
};
const allCached = (client: QueryClient) =>
  JSON.stringify(client.getQueryCache().getAll().map((q) => [q.queryKey, q.state.data]));

describe('customerKeyOf', () => {
  it('separates customers, and the same customer before and after becoming a VIP', () => {
    expect(new Set([GUEST_KEY, VIP, NORMAL, customerKeyOf({ id: 'u2', isVip: true })]).size).toBe(4);
  });
});

describe('guardVipPrices', () => {
  it('keeps VIP prices for a VIP', () => {
    expect(guardVipPrices(VIP, response)).toEqual(response);
  });

  it.each([GUEST_KEY, NORMAL, 'customer:unknown', 'pending'])('removes them everywhere for %s', (key) => {
    const guarded = guardVipPrices(key, response);
    expect(JSON.stringify(guarded)).not.toMatch(/vipPrice|600|550/);
    expect(guarded.products[0].variants[0]).toEqual({ id: 'v1', price: 1000 });
  });

  it('marks products without a VIP price for a VIP, so they do not wait for one', () => {
    const guarded = guardVipPrices(VIP, { products: [{ id: 'p2', price: 5, variants: [{ id: 'v', price: 5 }] }] });
    expect(guarded.products[0]).toEqual({ id: 'p2', price: 5, vipPrice: null, variants: [{ id: 'v', price: 5, vipPrice: null }] });
  });

  it('does not change the original, and accepts empty answers', () => {
    guardVipPrices(GUEST_KEY, response);
    expect(response.products[0].vipPrice).toBe(600);
    expect(guardVipPrices(GUEST_KEY, null)).toBeNull();
    expect(guardVipPrices(GUEST_KEY, undefined)).toBeUndefined();
  });
});

describe('dropOtherCustomers', () => {
  it('leaves no VIP data after logout, but keeps shared data', () => {
    const client = new QueryClient();
    client.setQueryData([VIP, 'products', 'trending'], response);
    client.setQueryData([VIP, 'product', 'p1'], response.products[0]);
    client.setQueryData([PUBLIC_KEY, 'category-tree'], ['dogs']);

    dropOtherCustomers(client, GUEST_KEY);

    expect(allCached(client)).not.toContain('vipPrice');
    expect(client.getQueryCache().getAll()).toHaveLength(1);
  });

  it('keeps guest products after login, but not what the guest did', () => {
    const client = new QueryClient();
    client.setQueryData([GUEST_KEY, 'products', 'trending'], []);
    client.setQueryData([GUEST_KEY, 'product', 'p1'], {});
    client.setQueryData([GUEST_KEY, 'recently-viewed', 4], []);

    dropOtherCustomers(client, VIP);

    expect(client.getQueryCache().getAll().map((q) => q.queryKey[1])).toEqual(['products', 'product']);
  });

  it('ignores a VIP answer that arrives after logout', async () => {
    const client = new QueryClient();
    let answer: (value: typeof response) => void = () => {};
    const observer = new QueryObserver(client, {
      queryKey: [VIP, 'products', 'trending'],
      queryFn: () => new Promise<typeof response>((resolve) => { answer = resolve; }),
    });
    const unsubscribe = observer.subscribe(() => {});
    await Promise.resolve();

    unsubscribe();
    dropOtherCustomers(client, GUEST_KEY);
    answer(response);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(allCached(client)).not.toContain('vipPrice');
  });
});

describe('keepPreviousFor', () => {
  const key = (customer: string, slug: string, page: number) => [customer, 'products', 'category', slug, { page }];
  const previous = { queryKey: key(VIP, 'dog', 1) };

  it('keeps the list while the page changes', () => {
    expect(keepPreviousFor(key(VIP, 'dog', 2), 4)('list', previous)).toBe('list');
  });
  it('never carries a list over to another customer', () => {
    expect(keepPreviousFor(key(GUEST_KEY, 'dog', 1), 4)('list', previous)).toBeUndefined();
  });
  it('does not show one category under the name of another', () => {
    expect(keepPreviousFor(key(VIP, 'cat', 1), 4)('list', previous)).toBeUndefined();
  });
});
