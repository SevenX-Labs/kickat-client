import type { QueryClient } from '@tanstack/react-query';

/**
 * Every cache entry starts with the customer it was loaded for, so a VIP, a normal
 * customer and a guest never read each other's data. Data that is the same for
 * everyone (categories, blogs, testimonials) uses PUBLIC_KEY.
 */
export const PUBLIC_KEY = 'public';
export const GUEST_KEY = 'guest';

export function customerKeyOf(user: { id: string; isVip?: boolean }): string {
  return `${user.isVip ? 'vip' : 'customer'}:${user.id}`;
}

/** The same products for every guest, and part of the ready-made pages */
const isGuestProduct = (key: readonly unknown[]) =>
  key[0] === GUEST_KEY && (key[1] === 'products' || key[1] === 'product');

/**
 * Deletes everything loaded for anyone other than `customerKey`, except what every guest can
 * see. Run on login and logout.
 */
export function dropOtherCustomers(client: QueryClient, customerKey: string): void {
  client.removeQueries({
    predicate: ({ queryKey }) =>
      queryKey[0] !== PUBLIC_KEY && queryKey[0] !== customerKey && !isGuestProduct(queryKey),
  });
}

/**
 * Only a VIP's own cache entries may hold VIP prices. The API already filters them;
 * this also covers a login or logout that happens while a request is on its way.
 */
export function guardVipPrices<T>(customerKey: string, data: T): T {
  return isVipKey(customerKey) ? withKnownVipPrices(data) : withoutVipPrices(data);
}

export const isVipKey = (customerKey: string | null) => customerKey?.startsWith('vip:') ?? false;

/**
 * Some answers leave out an empty VIP price. In a VIP's data that means "no VIP price", and
 * must not look like a guest's data, where it means "not known".
 */
function withKnownVipPrices<T>(value: T): T {
  if (Array.isArray(value)) return value.map(withKnownVipPrices) as T;
  if (value === null || typeof value !== 'object') return value;
  const copy = Object.fromEntries(Object.entries(value).map(([key, child]) => [key, withKnownVipPrices(child)]));
  return ('price' in copy && copy.vipPrice === undefined ? { ...copy, vipPrice: null } : copy) as T;
}

function withoutVipPrices<T>(value: T): T {
  if (Array.isArray(value)) return value.map(withoutVipPrices) as T;
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => key !== 'vipPrice')
      .map(([key, child]) => [key, withoutVipPrices(child)]),
  ) as T;
}

/**
 * Keeps the previous list on screen while a new page, sort or filter loads, but only
 * if the first `sameParts` parts of the key (customer, list, category) are unchanged.
 */
export function keepPreviousFor(queryKey: readonly unknown[], sameParts: number) {
  return <T>(previous: T | undefined, previousQuery: { queryKey: readonly unknown[] } | undefined) => {
    const isSameList = queryKey
      .slice(0, sameParts)
      .every((part, i) => part === previousQuery?.queryKey[i]);
    return isSameList ? previous : undefined;
  };
}
